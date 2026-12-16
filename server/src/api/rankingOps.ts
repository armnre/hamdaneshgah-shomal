import { z } from 'zod';
import { createEndpoint } from 'zitejs/backend';
import { query } from 'zitejs/db';
import { audit } from '../lib/server';
import { sendMail } from '../platform/mail';
import { bad, requireEntity } from '../lib/governance';
import { RANKING_WEIGHTS, rankingScore, termOf } from '../lib/policy';

export default createEndpoint({
  description: 'Term ranking of associations by program count & quality, hosting level, documentation, publications, entrepreneurship and deadline compliance; publish to faculties and groups',
  authenticated: true,
  inputSchema: z.object({
    action: z.enum(['list', 'compute', 'publish']).default('list'),
    academicYear: z.string().regex(/^\d{4}-\d{4}$/),
    term: z.enum(['1', '2']),
  }),
  outputSchema: z.any(),
  execute: async ({ input, context }) => {
    const access = await requireEntity(context.user, 'ranking');
    const manage = ['Super Admin', 'Associations Supervisor', 'Student Affairs Deputy'].includes(access.role);
    if (input.action === 'compute') {
      if (!manage) bad('محاسبه‌ی رتبه‌بندی با کارشناس انجمن‌ها یا معاونت است.', 'FORBIDDEN');
      const assocs = await query(`SELECT id, "name", "faculty"->>0 AS "facultyId" FROM "Associations" WHERE "active"`);
      const props = await query(
        `SELECT p."associationId", p."status", p."level", p."decidedAt", p."submittedAt", (p."data"::text LIKE '%"url"%') AS "documented",
                (SELECT (r."data"->>'quality')::numeric FROM "ProposalReviews" r WHERE r."proposalId" = p.id AND r."data" ? 'quality' ORDER BY r.created_at DESC LIMIT 1) AS "quality",
                EXISTS (SELECT 1 FROM "ProposalReviews" r WHERE r."proposalId" = p.id AND r."decision" = 'return') AS "returned"
         FROM "Proposals" p WHERE p."academicYear" = $1 AND p."status" <> 'Draft'`, [input.academicYear]);
      const reports = await query(`SELECT "associationId", "data", "submittedAt" FROM "AssociationReports" WHERE "academicYear" = $1 AND "kind" = 'performance' AND "term" IN ($2, 'annual') AND "status" IN ('Submitted', 'Accepted')`, [input.academicYear, input.term]);
      const inTerm = (d: unknown) => d && termOf(new Date(String(d))) === input.term;
      const raw = assocs.map((a) => {
        const mine = props.filter((p) => p.associationId === a.id && inTerm(p.submittedAt));
        const ok = mine.filter((p) => p.status === 'Approved');
        const q = ok.map((p) => Number(p.quality)).filter((n) => n > 0);
        const rep = reports.find((r) => r.associationId === a.id);
        const num = (k: string) => Number(String(rep?.data?.[k] ?? '0').replace(/[^\d.]/g, '')) || 0;
        return {
          a,
          x: {
            approvedCount: ok.length,
            qualityAvg: q.length ? q.reduce((s, n) => s + n, 0) / q.length : ok.length ? 3 : 0,
            levelPoints: ok.reduce((s, p) => s + (p.level === 'national' ? 3 : p.level === 'university' ? 2 : 1), 0),
            documented: ok.filter((p) => p.documented).length + (rep ? 1 : 0),
            publications: num('publications'),
            entrepreneurship: num('entrepreneurship'),
            onTimeRatio: mine.length ? mine.filter((p) => !p.returned).length / mine.length * (rep ? 1 : 0.5) : 0,
          },
        };
      });
      const max = (k: 'approvedCount' | 'levelPoints' | 'documented' | 'publications' | 'entrepreneurship') => Math.max(0, ...raw.map((r) => r.x[k]));
      const m = { approvedCount: max('approvedCount'), levelPoints: max('levelPoints'), documented: max('documented'), publications: max('publications'), entrepreneurship: max('entrepreneurship') };
      const scored = raw.map((r) => ({ ...r, s: rankingScore(r.x, m) })).sort((a, b) => b.s.total - a.s.total);
      let rank = 0, prev = -1;
      for (const [i, r] of scored.entries()) {
        if (r.s.total !== prev) { rank = i + 1; prev = r.s.total; }
        await query(`INSERT INTO "TermRankings" ("academicYear", "term", "associationId", "scores", "total", "rank") VALUES ($1,$2,$3,$4::jsonb,$5,$6)
          ON CONFLICT ("academicYear", "term", "associationId") DO UPDATE SET "scores"=EXCLUDED."scores", "total"=EXCLUDED."total", "rank"=EXCLUDED."rank", "publishedAt"=NULL`,
          [input.academicYear, input.term, r.a.id, JSON.stringify({ ...r.s.parts, raw: r.x }), r.s.total, rank]);
      }
      await audit(context.user, 'ranking:compute', 'ranking', `${input.academicYear}/${input.term}`);
    }
    if (input.action === 'publish') {
      if (!manage) bad('اعلام رتبه‌بندی با کارشناس انجمن‌ها یا معاونت است.', 'FORBIDDEN');
      const n = await query(`UPDATE "TermRankings" SET "publishedAt" = now() WHERE "academicYear"=$1 AND "term"=$2 RETURNING id`, [input.academicYear, input.term]);
      if (!n.length) bad('ابتدا رتبه‌بندی را محاسبه کنید.');
      // Announce to every faculty dean and group manager, each with their own faculty's associations.
      const rows = await query(`SELECT t."rank", t."total", a."name", a."faculty"->>0 AS "facultyId" FROM "TermRankings" t JOIN "Associations" a ON a.id = t."associationId" WHERE t."academicYear"=$1 AND t."term"=$2 ORDER BY t."rank"`, [input.academicYear, input.term]);
      const heads = await query(`SELECT u."email", m."faculty"->>0 AS "facultyId", m."label" FROM "AdminMembers" m JOIN "ziteUsers" u ON m."member" ? u.id WHERE m."active" AND m."role" IN ('Faculty Dean', 'Group Manager')`);
      const subject = `نتیجه‌ی رتبه‌بندی انجمن‌های علمی — ترم ${input.term === '1' ? 'اول' : 'دوم'} سال تحصیلی ${input.academicYear}`;
      for (const h of heads) {
        const list = rows.filter((r) => r.facultyId === h.facultyId);
        if (!h.email || !list.length) continue;
        const lines = list.map((r) => `رتبه ${r.rank} از ${rows.length} — انجمن علمی ${r.name} (امتیاز ${Number(r.total).toFixed(1)} از ۱۰۰)`);
        await sendMail({ to: h.email, subject, text: `${subject}\n\n${lines.join('\n')}`, html: `<div dir="rtl" style="font-family:Tahoma;line-height:2"><h3>${subject}</h3><ul>${lines.map((l) => `<li>${l}</li>`).join('')}</ul></div>` }).catch((e) => console.error('[ranking] mail', e));
      }
      await audit(context.user, 'ranking:publish', 'ranking', `${input.academicYear}/${input.term}`);
    }
    const params: unknown[] = [input.academicYear, input.term];
    let scope = '';
    if (access.role === 'Faculty Dean' || access.role === 'Group Manager') { params.push(access.facultyId ?? ''); scope = `AND a."faculty"->>0 = $3`; }
    const rows = await query(`SELECT t.*, a."name" AS "associationName", f."name" AS "facultyName" FROM "TermRankings" t JOIN "Associations" a ON a.id = t."associationId" LEFT JOIN "Faculties" f ON f.id = a."faculty"->>0
      WHERE t."academicYear"=$1 AND t."term"=$2 ${scope} ${manage ? '' : 'AND t."publishedAt" IS NOT NULL'} ORDER BY t."rank"`, params);
    return { rows, weights: RANKING_WEIGHTS, manage };
  },
});

import { z } from 'zod';
import { createEndpoint } from 'zitejs/backend';
import { query } from 'zitejs/db';
import { proposalScope, requireEntity } from '../lib/governance';

const KIND_FA: Record<string, string> = { seminar: 'همایش', course: 'دوره آموزشی', exhibition: 'نمایشگاه', visit: 'بازدید علمی', camp: 'اردو' };
const LEVEL_FA: Record<string, string> = { faculty: 'دانشکده‌ای', university: 'دانشگاهی', national: 'فرادانشگاهی' };

export default createEndpoint({
  description: 'Activity report broken down by kind, faculty, association, approval status, level and date range; also the standard Farnama export of approved activities',
  authenticated: true,
  inputSchema: z.object({
    kind: z.string().optional().nullable(),
    facultyId: z.string().optional().nullable(),
    associationId: z.string().optional().nullable(),
    status: z.string().optional().nullable(),
    level: z.string().optional().nullable(),
    academicYear: z.string().optional().nullable(),
    from: z.string().optional().nullable(),
    to: z.string().optional().nullable(),
    mode: z.enum(['report', 'farnama']).default('report'),
  }),
  outputSchema: z.any(),
  execute: async ({ input, context }) => {
    const access = await requireEntity(context.user, 'activityReports');
    const params: unknown[] = [];
    const where: string[] = [];
    proposalScope(access, params, where);
    const eq = (col: string, v: unknown) => { if (v) { params.push(v); where.push(`${col} = $${params.length}`); } };
    eq('p."kind"', input.kind); eq('p."facultyId"', input.facultyId); eq('p."associationId"', input.associationId);
    eq('p."level"', input.level); eq('p."academicYear"', input.academicYear);
    if (input.mode === 'farnama') where.push(`p."status" = 'Approved'`); else eq('p."status"', input.status);
    if (input.from) { params.push(input.from); where.push(`COALESCE(p."submittedAt", p.created_at) >= $${params.length}::timestamptz`); }
    if (input.to) { params.push(input.to); where.push(`COALESCE(p."submittedAt", p.created_at) < ($${params.length}::date + 1)`); }
    const W = where.length ? `WHERE ${where.join(' AND ')}` : '';

    const rows = await query(
      `SELECT p.id, p."number", p."kind", p."title", p."status", p."level", p."academicYear", p."budget"::float AS "budget", p."locked",
              p."submittedAt", p."decidedAt", a."name" AS "associationName", f."name" AS "facultyName",
              p."data"->>'startDate' AS "startDate", p."data"->>'endDate' AS "endDate", p."data"->>'place' AS "place",
              p."data"->'participants' AS "participants",
              round((EXTRACT(EPOCH FROM (p."decidedAt" - p."submittedAt")) / 86400.0)::numeric, 1)::float AS "approvalDays",
              (SELECT json_agg(json_build_object('stage', r."stage", 'decision', r."decision", 'by', r."actorName", 'at', r.created_at) ORDER BY r.created_at)
                 FROM "ProposalReviews" r WHERE r."proposalId" = p.id) AS "trail"
       FROM "Proposals" p LEFT JOIN "Associations" a ON a.id = p."associationId" LEFT JOIN "Faculties" f ON f.id = p."facultyId"
       ${W} ORDER BY COALESCE(p."submittedAt", p.created_at) DESC LIMIT 5000`, params);

    if (input.mode === 'farnama') {
      // Standard columns for bulk entry into the Ministry's Farnama cultural record system.
      const out: Record<string, unknown>[] = [];
      for (const r of rows) {
        const people = Array.isArray(r.participants) ? (r.participants as Record<string, string>[]) : [];
        const base = {
          'کد فعالیت': `SHM-${String(r.number).padStart(5, '0')}`,
          'عنوان فعالیت': r.title,
          'نوع فعالیت': KIND_FA[r.kind] ?? r.kind,
          'سطح فعالیت': LEVEL_FA[r.level] ?? r.level,
          'تشکل برگزارکننده': `انجمن علمی ${r.associationName ?? ''}`,
          'دانشکده': r.facultyName ?? '',
          'تاریخ شروع': r.startDate ?? '',
          'تاریخ پایان': r.endDate ?? r.startDate ?? '',
          'سال تحصیلی': r.academicYear ?? '',
          'تاریخ تأیید نهایی': r.decidedAt ? new Date(r.decidedAt).toISOString().slice(0, 10) : '',
        };
        if (!people.length) out.push({ ...base, 'نام و نام خانوادگی': '', 'شماره دانشجویی': '', 'کد ملی': '', 'نقش': '' });
        for (const s of people) out.push({ ...base, 'نام و نام خانوادگی': s.fullName ?? s.name ?? '', 'شماره دانشجویی': s.studentNumber ?? s.studentId ?? '', 'کد ملی': s.nationalId ?? '', 'نقش': s.role ?? 'شرکت‌کننده' });
      }
      return { rows: out, count: rows.length };
    }

    const sum = (key: string) => {
      const m = new Map<string, { key: string; total: number; approved: number; budget: number }>();
      for (const r of rows) {
        const k = String(r[key] ?? '—');
        const e = m.get(k) ?? { key: k, total: 0, approved: 0, budget: 0 };
        e.total++; if (r.status === 'Approved') { e.approved++; e.budget += Number(r.budget) || 0; }
        m.set(k, e);
      }
      return [...m.values()].sort((a, b) => b.total - a.total);
    };
    const approved = rows.filter((r) => r.status === 'Approved');
    const days = approved.map((r) => Number(r.approvalDays)).filter((n) => Number.isFinite(n));
    return {
      rows: rows.map(({ participants: _p, ...r }) => r),
      summary: {
        total: rows.length,
        approved: approved.length,
        rejected: rows.filter((r) => r.status === 'Rejected').length,
        inProgress: rows.filter((r) => !['Draft', 'Approved', 'Rejected'].includes(r.status)).length,
        approvedBudget: approved.reduce((s, r) => s + (Number(r.budget) || 0), 0),
        avgApprovalDays: days.length ? Math.round((days.reduce((a, b) => a + b, 0) / days.length) * 10) / 10 : null,
      },
      byKind: sum('kind'), byFaculty: sum('facultyName'), byAssociation: sum('associationName'), byStatus: sum('status'), byLevel: sum('level'),
    };
  },
});

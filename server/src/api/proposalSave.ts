import { z } from 'zod';
import { createEndpoint } from 'zitejs/backend';
import { query } from 'zitejs/db';
import { audit } from '../lib/server';
import { actorName, fail, loadProposal, requireProposalAccess } from '../lib/proposals';
import { PROPOSAL_KINDS, proposalEditable } from '../lib/policy';
import { parseLevel, academicYearOf, firstStage } from '../lib/policy';
import { toAsciiDigits } from '../lib/policy';
import { notifyStage } from '../lib/notify';

export default createEndpoint({
  description: 'Creates or updates a proposal draft, optionally submitting it for review',
  authenticated: true,
  inputSchema: z.object({
    id: z.string().optional(),
    kind: z.enum(PROPOSAL_KINDS),
    title: z.string().trim().max(300),
    associationId: z.string().optional().nullable(),
    data: z.record(z.unknown()),
    submit: z.boolean().default(false),
  }),
  outputSchema: z.any(),
  execute: async ({ input, context }) => {
    const access = await requireProposalAccess(context.user);
    if (!['Association Manager', 'Super Admin', 'Associations Supervisor'].includes(access.role)) fail('فقط دبیر انجمن یا کارشناس انجمن‌ها می‌تواند درخواست ثبت کند.', 'FORBIDDEN');
    const json = JSON.stringify(input.data ?? {});
    if (json.length > 200_000) fail('حجم اطلاعات فرم بیش از حد مجاز است.');
    const associationId = access.role === 'Association Manager' ? access.associationId : input.associationId || null;
    if (!associationId) fail('انجمن برگزارکننده را انتخاب کنید.');
    if (input.submit) {
      if (!input.title || input.title.length < 3) fail('عنوان کامل برنامه را وارد کنید.');
      if (input.data?.confirm !== true) fail('تأیید صحت مطالب توسط دبیر انجمن الزامی است.');
      if (input.kind === 'camp' && input.data?.commitment !== true) fail('تعهد به رعایت آیین‌نامه‌ی اردوهای دانشجویی الزامی است.');
    }
    const level = parseLevel(input.data?.level);
    if (input.submit && !level) fail('سطح برگزاری برنامه (دانشکده‌ای، دانشگاهی یا فرادانشگاهی) را انتخاب کنید.');
    const budget = Number(toAsciiDigits(String(input.data?.budget ?? '0'))) || 0;
    const fac = await query(`SELECT "faculty"->>0 AS f FROM "Associations" WHERE id = $1`, [associationId]);
    const facultyId = (fac[0]?.f as string | undefined) ?? null;
    const year = academicYearOf(new Date());
    const status = input.submit ? firstStage(level ?? 'university') : undefined;
    let id = input.id;
    if (id) {
      const p = await loadProposal(id, access);
      if (!proposalEditable(p.status)) fail('این درخواست در جریان بررسی است و قابل ویرایش نیست.');
      await query(
        `UPDATE "Proposals" SET "kind" = $2, "title" = $3, "associationId" = $4, "data" = $5::jsonb,
           "status" = COALESCE($6, "status"), "submittedAt" = CASE WHEN $6 IS NULL THEN "submittedAt" ELSE now() END, updated_at = now()
         WHERE id = $1`, [id, input.kind, input.title || 'بدون عنوان', associationId, json, status ?? null]);
    } else {
      const r = await query(
        `INSERT INTO "Proposals" ("kind", "title", "associationId", "data", "status", "submittedAt", "createdBy", "createdByEmail")
         VALUES ($1, $2, $3, $4::jsonb, $5, CASE WHEN $5 = 'Draft' THEN NULL ELSE now() END, $6, $7) RETURNING id`,
        [input.kind, input.title || 'بدون عنوان', associationId, json, status ?? 'Draft', context.user.id, context.user.email]);
      id = String(r[0].id);
    }
    await query(`UPDATE "Proposals" SET "level" = $2, "facultyId" = $3, "academicYear" = COALESCE("academicYear", $4), "budget" = $5,
        "stageEnteredAt" = CASE WHEN $6 THEN now() ELSE "stageEnteredAt" END WHERE id = $1`, [id, level ?? 'university', facultyId, year, budget, input.submit]);
    if (input.submit) {
      await query(
        `INSERT INTO "ProposalReviews" ("proposalId", "stage", "decision", "actorId", "actorEmail", "actorName", "actorRole")
         VALUES ($1, 'Secretary', 'submit', $2, $3, $4, $5)`,
        [id, context.user.id, context.user.email, await actorName(context.user.id, context.user.email), access.role]);
    }
    await audit(context.user, input.submit ? 'submit' : input.id ? 'update' : 'create', 'proposals', id!, `${input.kind}: ${input.title}`);
    if (input.submit) await notifyStage(id!).catch((e) => console.error('[notify]', e instanceof Error ? e.message : e));
    return { id };
  },
});

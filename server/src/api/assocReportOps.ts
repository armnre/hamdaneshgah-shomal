import { z } from 'zod';
import { createEndpoint } from 'zitejs/backend';
import { query } from 'zitejs/db';
import { audit } from '../lib/server';
import { actorName } from '../lib/proposals';
import { associationScope, bad, isYearLocked, requireEntity } from '../lib/governance';

export default createEndpoint({
  description: 'Association performance and financial reports: secretaries draft and submit, the associations office accepts or returns them',
  authenticated: true,
  inputSchema: z.object({
    action: z.enum(['list', 'get', 'save', 'review']),
    id: z.string().optional(),
    associationId: z.string().optional(),
    academicYear: z.string().regex(/^\d{4}-\d{4}$/).optional(),
    term: z.enum(['1', '2', 'annual']).optional(),
    kind: z.enum(['performance', 'financial']).optional(),
    data: z.record(z.unknown()).optional(),
    submit: z.boolean().optional(),
    decision: z.enum(['accept', 'return']).optional(),
    note: z.string().trim().max(3000).optional(),
  }),
  outputSchema: z.any(),
  execute: async ({ input, context }) => {
    const access = await requireEntity(context.user, 'assocReports');
    const reviewer = ['Super Admin', 'Associations Supervisor', 'Student Affairs Deputy'].includes(access.role);
    const load = async (id: string) => {
      const r = await query(`SELECT t.*, a."name" AS "associationName" FROM "AssociationReports" t JOIN "Associations" a ON a.id = t."associationId" WHERE t.id = $1`, [id]);
      if (!r[0]) bad('گزارش پیدا نشد.', 'NOT_FOUND');
      if (access.role === 'Association Manager' && r[0].associationId !== access.associationId) bad('این گزارش متعلق به انجمن شما نیست.', 'FORBIDDEN');
      return r[0];
    };
    if (input.action === 'list') {
      const params: unknown[] = []; const where: string[] = [];
      associationScope(access, params, where);
      if (input.academicYear) { params.push(input.academicYear); where.push(`t."academicYear" = $${params.length}`); }
      const rows = await query(`SELECT t.id, t."associationId", t."academicYear", t."term", t."kind", t."status", t."submittedAt", t."reviewNote", t.updated_at AS "updatedAt", a."name" AS "associationName"
        FROM "AssociationReports" t JOIN "Associations" a ON a.id = t."associationId" ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY t.updated_at DESC LIMIT 1000`, params);
      return { rows, reviewer, myAssociationId: access.associationId };
    }
    if (input.action === 'get') return { report: await load(input.id ?? ''), reviewer };
    if (input.action === 'review') {
      if (!reviewer) bad('بررسی گزارش‌ها با کارشناس انجمن‌ها یا معاونت است.', 'FORBIDDEN');
      const cur = await load(input.id ?? '');
      if (cur.status !== 'Submitted') bad('فقط گزارش ارسال‌شده قابل بررسی است.');
      if (input.decision === 'return' && !input.note) bad('دلیل بازگشت را بنویسید.');
      await query(`UPDATE "AssociationReports" SET "status"=$2, "reviewNote"=$3, "reviewedBy"=$4, "reviewedAt"=now(), updated_at=now() WHERE id=$1`,
        [cur.id, input.decision === 'accept' ? 'Accepted' : 'Returned', input.note || null, await actorName(context.user.id, context.user.email)]);
      await audit(context.user, `report:${input.decision}`, 'assocReports', cur.id);
      return { ok: true };
    }
    // save (create or update), optionally submit
    const associationId = access.role === 'Association Manager' ? access.associationId : input.associationId;
    if (!associationId || !input.academicYear || !input.term || !input.kind) bad('انجمن، سال، ترم و نوع گزارش را مشخص کنید.');
    if (await isYearLocked(input.academicYear!)) bad('این سال تحصیلی بایگانی و قفل شده است.');
    const json = JSON.stringify(input.data ?? {});
    if (json.length > 200_000) bad('حجم گزارش بیش از حد مجاز است.');
    const existing = await query(`SELECT id, "status" FROM "AssociationReports" WHERE "associationId"=$1 AND "academicYear"=$2 AND "term"=$3 AND "kind"=$4`, [associationId, input.academicYear, input.term, input.kind]);
    if (existing[0] && ['Submitted', 'Accepted'].includes(existing[0].status)) bad('این گزارش ارسال شده و تا بررسی قابل ویرایش نیست.');
    const status = input.submit ? 'Submitted' : 'Draft';
    const r = await query(`INSERT INTO "AssociationReports" ("associationId", "academicYear", "term", "kind", "data", "status", "submittedAt")
      VALUES ($1,$2,$3,$4,$5::jsonb,$6, CASE WHEN $6='Submitted' THEN now() END)
      ON CONFLICT ("associationId", "academicYear", "term", "kind") DO UPDATE SET "data"=EXCLUDED."data", "status"=EXCLUDED."status", "submittedAt"=EXCLUDED."submittedAt", updated_at=now()
      RETURNING id`, [associationId, input.academicYear, input.term, input.kind, json, status]);
    await audit(context.user, input.submit ? 'submit' : 'save', 'assocReports', String(r[0].id));
    return { id: String(r[0].id) };
  },
});

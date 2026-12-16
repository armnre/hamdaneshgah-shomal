import { z } from 'zod';
import { createEndpoint } from 'zitejs/backend';
import { query } from 'zitejs/db';
import { audit } from '../lib/server';
import { associationScope, bad, requireEntity } from '../lib/governance';
import { advisorNeedsRenewal } from '../lib/policy';

const advisor = z.object({
  associationId: z.string().min(1),
  academicYear: z.string().regex(/^\d{4}-\d{4}$/, 'قالب سال تحصیلی: ۱۴۰۴-۱۴۰۵'),
  fullName: z.string().trim().min(3).max(150),
  academicRank: z.string().trim().max(60).optional().nullable(),
  email: z.string().trim().email().optional().nullable().or(z.literal('')),
  phone: z.string().trim().max(20).optional().nullable(),
  decreeNumber: z.string().trim().max(60).optional().nullable(),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  decreeUrl: z.string().trim().max(500).optional().nullable(),
  notes: z.string().trim().max(3000).optional().nullable(),
});

export default createEndpoint({
  description: 'Faculty advisor files (one-year decree) per association, with renewal warnings',
  authenticated: true,
  inputSchema: z.object({ action: z.enum(['list', 'save', 'delete']), id: z.string().optional(), data: advisor.optional() }),
  outputSchema: z.any(),
  execute: async ({ input, context }) => {
    const access = await requireEntity(context.user, 'advisors');
    const editor = ['Super Admin', 'Associations Supervisor', 'Student Affairs Deputy'].includes(access.role);
    if (input.action === 'list') {
      const params: unknown[] = []; const where: string[] = [];
      associationScope(access, params, where, 'f."associationId"');
      const rows = await query(`SELECT f.*, a."name" AS "associationName",
          NOT EXISTS (SELECT 1 FROM "AdvisorFiles" g WHERE g."associationId" = f."associationId" AND g."startDate" > f."startDate") AS "isCurrent"
        FROM "AdvisorFiles" f JOIN "Associations" a ON a.id = f."associationId" ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY f."endDate" ASC`, params);
      const now = new Date();
      const withState = rows.map((r) => ({ ...r, expired: new Date(r.endDate) < now, needsRenewal: r.isCurrent && advisorNeedsRenewal(r.endDate, now) }));
      const missing = await query(`SELECT a.id, a."name" FROM "Associations" a WHERE a."active" AND NOT EXISTS (SELECT 1 FROM "AdvisorFiles" f WHERE f."associationId" = a.id AND f."endDate" >= now()::date) ORDER BY a."name"`);
      return { rows: withState, missing: access.role === 'Association Manager' ? missing.filter((m) => m.id === access.associationId) : missing, canEdit: editor };
    }
    if (!editor) bad('ثبت پرونده‌ی استاد مشاور با کارشناس انجمن‌ها یا معاونت است.', 'FORBIDDEN');
    if (input.action === 'delete') {
      await query(`DELETE FROM "AdvisorFiles" WHERE id = $1`, [input.id ?? '']);
      await audit(context.user, 'delete', 'advisors', input.id ?? '');
      return { ok: true };
    }
    const d = input.data ?? bad('اطلاعات ناقص است.');
    const s = new Date(d!.startDate), e = new Date(d!.endDate);
    if (!(e > s)) bad('تاریخ پایان باید بعد از تاریخ شروع باشد.');
    if (e.getTime() - s.getTime() > 366 * 864e5) bad('حکم استاد مشاور حداکثر یک‌ساله است.');
    const vals = [d!.associationId, d!.academicYear, d!.fullName, d!.academicRank || null, d!.email || null, d!.phone || null, d!.decreeNumber || null, d!.startDate, d!.endDate, d!.decreeUrl || null, d!.notes || null];
    if (input.id) {
      await query(`UPDATE "AdvisorFiles" SET "associationId"=$2, "academicYear"=$3, "fullName"=$4, "academicRank"=$5, "email"=$6, "phone"=$7, "decreeNumber"=$8, "startDate"=$9, "endDate"=$10, "decreeUrl"=$11, "notes"=$12,
        "renewalWarnedAt" = CASE WHEN "endDate" <> $10::date THEN NULL ELSE "renewalWarnedAt" END, updated_at=now() WHERE id=$1`, [input.id, ...vals]);
      await audit(context.user, 'update', 'advisors', input.id);
      return { id: input.id };
    }
    const r = await query(`INSERT INTO "AdvisorFiles" ("associationId", "academicYear", "fullName", "academicRank", "email", "phone", "decreeNumber", "startDate", "endDate", "decreeUrl", "notes") VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING id`, vals);
    await audit(context.user, 'create', 'advisors', String(r[0].id));
    return { id: String(r[0].id) };
  },
});

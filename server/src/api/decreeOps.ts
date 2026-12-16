import { z } from 'zod';
import { createEndpoint } from 'zitejs/backend';
import { query } from 'zitejs/db';
import { audit } from '../lib/server';
import { actorName } from '../lib/proposals';
import { associationScope, bad, requireEntity, sha256Hex, verifyCode } from '../lib/governance';

const SIGNERS = ['Super Admin', 'Student Affairs Deputy', 'Associations Supervisor'];
const decreeInput = z.object({
  associationId: z.string().min(1),
  academicYear: z.string().regex(/^\d{4}-\d{4}$/, 'قالب سال تحصیلی: ۱۴۰۴-۱۴۰۵'),
  personName: z.string().trim().min(3).max(150),
  personEmail: z.string().trim().email().optional().nullable().or(z.literal('')),
  studentNumber: z.string().trim().max(20).optional().nullable(),
  position: z.string().trim().min(2).max(100),
  startDate: z.string().optional().nullable(),
  endDate: z.string().optional().nullable(),
  body: z.string().trim().max(5000).optional().default(''),
});

/** The text that is hashed and signed — any later change breaks verification. */
const canonical = (d: Record<string, unknown>) =>
  JSON.stringify(['number', 'associationId', 'academicYear', 'personName', 'studentNumber', 'position', 'startDate', 'endDate', 'body'].map((k) => String(d[k] ?? '')));

export default createEndpoint({
  description: 'Association responsibility decrees: list, view, draft, electronically sign (drawn signature + content hash + verification code) and revoke',
  authenticated: true,
  inputSchema: z.object({
    action: z.enum(['list', 'get', 'save', 'sign', 'revoke']),
    id: z.string().optional(),
    data: decreeInput.optional(),
    signatureImage: z.string().max(400_000).optional(),
    reason: z.string().trim().max(1000).optional(),
    academicYear: z.string().optional(),
  }),
  outputSchema: z.any(),
  execute: async ({ input, context }) => {
    const access = await requireEntity(context.user, 'decrees');
    const load = async (id: string) => {
      const r = await query(`SELECT d.*, a."name" AS "associationName", a."logoUrl" AS "associationLogo" FROM "AssociationDecrees" d JOIN "Associations" a ON a.id = d."associationId" WHERE d.id = $1`, [id]);
      if (!r[0]) bad('حکم پیدا نشد.', 'NOT_FOUND');
      if (access.role === 'Association Manager' && r[0].associationId !== access.associationId) bad('این حکم متعلق به انجمن شما نیست.', 'FORBIDDEN');
      return r[0];
    };
    if (input.action === 'list') {
      const params: unknown[] = []; const where: string[] = [];
      associationScope(access, params, where, 'd."associationId"');
      if (access.role === 'Association Manager') where.push(`d."status" <> 'Draft'`);
      if (input.academicYear) { params.push(input.academicYear); where.push(`d."academicYear" = $${params.length}`); }
      const rows = await query(`SELECT d.id, d."number", d."personName", d."position", d."academicYear", d."status", d."signedAt", d."signerName", d."verifyCode", a."name" AS "associationName"
        FROM "AssociationDecrees" d JOIN "Associations" a ON a.id = d."associationId" ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY d.created_at DESC LIMIT 1000`, params);
      return { rows, canSign: SIGNERS.includes(access.role) };
    }
    if (input.action === 'get') return { decree: await load(input.id ?? ''), canSign: SIGNERS.includes(access.role) };
    if (!SIGNERS.includes(access.role)) bad('صدور و امضای حکم فقط با کارشناس انجمن‌ها یا معاونت است.', 'FORBIDDEN');

    if (input.action === 'save') {
      const d = input.data ?? bad('اطلاعات حکم ناقص است.');
      if (input.id) {
        const cur = await load(input.id);
        if (cur.status !== 'Draft') bad('حکم امضاشده قابل ویرایش نیست؛ در صورت نیاز آن را ابطال و حکم جدید صادر کنید.');
        await query(`UPDATE "AssociationDecrees" SET "associationId"=$2, "academicYear"=$3, "personName"=$4, "personEmail"=$5, "studentNumber"=$6, "position"=$7, "startDate"=$8, "endDate"=$9, "body"=$10, updated_at=now() WHERE id=$1`,
          [input.id, d!.associationId, d!.academicYear, d!.personName, d!.personEmail || null, d!.studentNumber || null, d!.position, d!.startDate || null, d!.endDate || null, d!.body]);
        await audit(context.user, 'update', 'decrees', input.id);
        return { id: input.id };
      }
      const r = await query(`INSERT INTO "AssociationDecrees" ("associationId", "academicYear", "personName", "personEmail", "studentNumber", "position", "startDate", "endDate", "body", "createdBy")
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id`,
        [d!.associationId, d!.academicYear, d!.personName, d!.personEmail || null, d!.studentNumber || null, d!.position, d!.startDate || null, d!.endDate || null, d!.body, context.user.id]);
      await audit(context.user, 'create', 'decrees', String(r[0].id));
      return { id: String(r[0].id) };
    }
    if (input.action === 'sign') {
      const cur = await load(input.id ?? '');
      if (cur.status !== 'Draft') bad('این حکم قبلاً امضا شده است.');
      if (!input.signatureImage?.startsWith('data:image/png;base64,')) bad('امضای خود را در کادر رسم کنید.');
      const signerName = await actorName(context.user.id, context.user.email);
      const hash = await sha256Hex(`${canonical(cur)}|${signerName}|${context.user.id}`);
      const code = verifyCode();
      const done = await query(`UPDATE "AssociationDecrees" SET "status"='Signed', "signerId"=$2, "signerName"=$3, "signerRole"=$4, "signatureImage"=$5, "contentHash"=$6, "verifyCode"=$7, "signedAt"=now(), updated_at=now()
        WHERE id=$1 AND "status"='Draft' RETURNING id`, [cur.id, context.user.id, signerName, access.role, input.signatureImage, hash, code]);
      if (!done.length) bad('وضعیت حکم هم‌زمان تغییر کرد.', 'CONFLICT');
      await audit(context.user, 'sign', 'decrees', cur.id, `hash ${hash.slice(0, 16)}`);
      return { verifyCode: code };
    }
    const cur = await load(input.id ?? '');
    if (cur.status !== 'Signed') bad('فقط حکم امضاشده ابطال می‌شود.');
    if (!input.reason) bad('دلیل ابطال را بنویسید.');
    await query(`UPDATE "AssociationDecrees" SET "status"='Revoked', "revokedReason"=$2, updated_at=now() WHERE id=$1`, [cur.id, input.reason]);
    await audit(context.user, 'revoke', 'decrees', cur.id, input.reason!);
    return { ok: true };
  },
});

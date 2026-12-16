import { z } from 'zod';
import { createEndpoint } from 'zitejs/backend';
import { query } from 'zitejs/db';
import { audit } from '../lib/server';
import { actorName } from '../lib/proposals';
import { associationScope, bad, requireEntity, verifyCode } from '../lib/governance';
import { certificateAllowed } from '../lib/policy';

export default createEndpoint({
  description: 'Certificates for the secretary and council members — issued only after the association\'s performance report is accepted (Article 31)',
  authenticated: true,
  inputSchema: z.object({
    action: z.enum(['list', 'issue', 'get', 'eligibility']),
    id: z.string().optional(),
    associationId: z.string().optional(),
    academicYear: z.string().regex(/^\d{4}-\d{4}$/).optional(),
    people: z.array(z.object({ personName: z.string().trim().min(3).max(150), studentNumber: z.string().trim().max(20).optional().nullable(), role: z.string().trim().min(2).max(80) })).max(30).optional(),
  }),
  outputSchema: z.any(),
  execute: async ({ input, context }) => {
    const access = await requireEntity(context.user, 'certificates');
    const issuer = ['Super Admin', 'Associations Supervisor', 'Student Affairs Deputy'].includes(access.role);
    if (input.action === 'list') {
      const params: unknown[] = []; const where: string[] = [];
      associationScope(access, params, where, 'c."associationId"');
      const rows = await query(`SELECT c.*, a."name" AS "associationName" FROM "Certificates" c JOIN "Associations" a ON a.id = c."associationId" ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY c."issuedAt" DESC LIMIT 1000`, params);
      return { rows, issuer };
    }
    if (input.action === 'get') {
      const r = await query(`SELECT c.*, a."name" AS "associationName", a."logoUrl" AS "associationLogo" FROM "Certificates" c JOIN "Associations" a ON a.id = c."associationId" WHERE c.id = $1`, [input.id ?? '']);
      if (!r[0]) bad('گواهی پیدا نشد.', 'NOT_FOUND');
      if (access.role === 'Association Manager' && r[0].associationId !== access.associationId) bad('دسترسی ندارید.', 'FORBIDDEN');
      return { certificate: r[0] };
    }
    if (!input.associationId || !input.academicYear) bad('انجمن و سال تحصیلی را انتخاب کنید.');
    const report = await query(`SELECT id, "status" FROM "AssociationReports" WHERE "associationId"=$1 AND "academicYear"=$2 AND "kind"='performance' ORDER BY ("status"='Accepted') DESC, updated_at DESC LIMIT 1`, [input.associationId, input.academicYear]);
    const ok = certificateAllowed(report[0]?.status);
    if (input.action === 'eligibility') {
      const council = await query(`SELECT t."personName", p."name" AS "role" FROM "LeadershipTerms" t JOIN "Positions" p ON p.id = t."positionId" JOIN "AssociationYears" y ON y.id = t."associationYearId"
        JOIN "AcademicYears" ay ON ay.id = y."academicYearId" WHERE y."associationId" = $1 AND translate(ay."title", '۰۱۲۳۴۵۶۷۸۹', '0123456789') = $2 AND coalesce(t."personName", '') <> ''`, [input.associationId, input.academicYear]);
      return { allowed: ok, reportStatus: report[0]?.status ?? null, council };
    }
    if (!issuer) bad('صدور گواهی با کارشناس انجمن‌ها یا معاونت است.', 'FORBIDDEN');
    if (!ok) bad('طبق ماده ۳۱ آیین‌نامه، صدور گواهی منوط به ارائه و پذیرش گزارش عملکرد انجمن در همان سال است.');
    if (!input.people?.length) bad('حداقل یک نفر را برای صدور گواهی وارد کنید.');
    const by = await actorName(context.user.id, context.user.email);
    const ids: string[] = [];
    for (const p of input.people!) {
      const r = await query(`INSERT INTO "Certificates" ("associationId", "academicYear", "personName", "studentNumber", "role", "reportId", "verifyCode", "issuedBy", "issuedByName") VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id`,
        [input.associationId, input.academicYear, p.personName, p.studentNumber || null, p.role, report[0].id, verifyCode(), context.user.id, by]);
      ids.push(String(r[0].id));
    }
    await audit(context.user, 'issue', 'certificates', input.associationId!, `${ids.length} certificates ${input.academicYear}`);
    return { ids };
  },
});

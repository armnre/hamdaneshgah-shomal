import { z } from 'zod';
import { createEndpoint } from 'zitejs/backend';
import { query } from 'zitejs/db';
import { requireEntity } from '../lib/governance';
import { academicYearOf, termOf } from '../lib/policy';

export default createEndpoint({
  description: 'Lookup lists (associations, faculties, academic years) for the governance pages, scoped to the caller',
  authenticated: true,
  inputSchema: z.object({}),
  outputSchema: z.any(),
  execute: async ({ context }) => {
    const access = await requireEntity(context.user, 'proposals');
    const [associations, faculties, years] = await Promise.all([
      query(`SELECT id, "name", "faculty"->>0 AS "facultyId" FROM "Associations" WHERE "active" ORDER BY "name"`),
      query(`SELECT id, "name" FROM "Faculties" WHERE coalesce("active", true) ORDER BY "sortOrder" NULLS LAST, "name"`),
      query(`SELECT DISTINCT y FROM (SELECT "academicYear" AS y FROM "Proposals" UNION SELECT "academicYear" FROM "YearArchives"
             UNION SELECT translate("title", '۰۱۲۳۴۵۶۷۸۹', '0123456789') FROM "AcademicYears") s WHERE y ~ '^\\d{4}-\\d{4}$' ORDER BY y DESC`),
    ]);
    const now = new Date();
    const current = academicYearOf(now);
    const ys = years.map((r) => String(r.y));
    if (!ys.includes(current)) ys.unshift(current);
    const scopedAssoc = access.role === 'Association Manager' ? associations.filter((a) => a.id === access.associationId)
      : (access.role === 'Faculty Dean' || access.role === 'Group Manager') ? associations.filter((a) => a.facultyId === access.facultyId) : associations;
    return { associations: scopedAssoc, faculties, years: ys, currentYear: current, currentTerm: termOf(now), role: access.role, associationId: access.associationId };
  },
});

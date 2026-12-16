import { z } from 'zod';
import { createEndpoint } from 'zitejs/backend';
import { query } from 'zitejs/db';
import { audit } from '../lib/server';
import { bad, lockYear, requireEntity, yearMetrics } from '../lib/governance';
import { academicYearOf } from '../lib/policy';

export default createEndpoint({
  description: 'Annual archive: lists academic years with their indicators, locks a finished year, and compares years',
  authenticated: true,
  inputSchema: z.object({
    action: z.enum(['list', 'lock', 'compare']).default('list'),
    academicYear: z.string().regex(/^\d{4}-\d{4}$/).optional(),
    years: z.array(z.string().regex(/^\d{4}-\d{4}$/)).max(10).optional(),
  }),
  outputSchema: z.any(),
  execute: async ({ input, context }) => {
    const access = await requireEntity(context.user, 'archive');
    const current = academicYearOf(new Date());
    if (input.action === 'lock') {
      if (!['Super Admin', 'Student Affairs Deputy'].includes(access.role)) bad('قفل بایگانی فقط با معاونت یا مدیر کل است.', 'FORBIDDEN');
      if (!input.academicYear) bad('سال تحصیلی را انتخاب کنید.');
      if (input.academicYear! >= current) bad('سال تحصیلی جاری را نمی‌توان پیش از پایان آن بایگانی کرد.');
      const r = await lockYear(input.academicYear!, context.user.email, false);
      await audit(context.user, 'archive:lock', 'archive', input.academicYear!, `${r.locked} proposals locked`);
      return r;
    }
    const known = await query(
      `SELECT y AS "academicYear", a."lockedAt", a."auto", a."metrics" FROM (
         SELECT DISTINCT "academicYear" AS y FROM "Proposals" WHERE "academicYear" IS NOT NULL
         UNION SELECT "academicYear" FROM "YearArchives") s
       LEFT JOIN "YearArchives" a ON a."academicYear" = s.y ORDER BY y DESC`);
    if (input.action === 'compare') {
      const pick = input.years?.length ? input.years : known.map((k) => String(k.academicYear)).slice(0, 5);
      const out = [];
      for (const y of pick) {
        const k = known.find((x) => x.academicYear === y);
        out.push({ academicYear: y, locked: !!k?.lockedAt, ...(k?.metrics && Object.keys(k.metrics).length ? k.metrics : await yearMetrics(y)) });
      }
      return { current, years: out };
    }
    const list = [];
    for (const k of known) list.push({ academicYear: k.academicYear, lockedAt: k.lockedAt, auto: k.auto, locked: !!k.lockedAt, metrics: k.lockedAt ? k.metrics : await yearMetrics(String(k.academicYear)) });
    return { current, years: list };
  },
});

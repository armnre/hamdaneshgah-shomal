import { z } from 'zod';
import { createEndpoint } from 'zitejs/backend';
import { query } from 'zitejs/db';
import { requireProposalAccess } from '../lib/proposals';
import { STAGE_ROLE } from '../lib/policy';

export default createEndpoint({
  description: 'Lists official proposals visible to the signed-in reviewer or secretary',
  authenticated: true,
  inputSchema: z.object({ scope: z.enum(['inbox', 'all']).default('all') }),
  outputSchema: z.any(),
  execute: async ({ input, context }) => {
    const access = await requireProposalAccess(context.user);
    const where: string[] = [];
    const params: unknown[] = [];
    if (access.role === 'Association Manager') {
      params.push(access.associationId ?? '');
      where.push(`p."associationId" = $${params.length}`);
    } else if (access.role !== 'Super Admin' && access.role !== 'Associations Supervisor') {
      // حراست و معاونت فقط درخواست‌های ارسال‌شده را می‌بینند (نه پیش‌نویس انجمن‌ها)
      where.push(`p."status" NOT IN ('Draft')`);
    }
    const myStages = Object.entries(STAGE_ROLE).filter(([, r]) => access.role === 'Super Admin' || r === access.role).map(([s]) => s);
    if (input?.scope === 'inbox') {
      if (access.role === 'Association Manager') where.push(`p."status" IN ('Draft', 'Revision')`);
      else { params.push(myStages); where.push(`p."status" = ANY($${params.length})`); }
    }
    const rows = await query(
      `SELECT p.id, p."number", p."kind", p."title", p."status", p."submittedAt", p."decidedAt", p.updated_at AS "updatedAt", p.created_at AS "createdAt",
              p."createdByEmail", a."name" AS "associationName",
              p."data"->>'startDate' AS "startDate"
       FROM "Proposals" p LEFT JOIN "Associations" a ON a.id = p."associationId"
       ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
       ORDER BY p.updated_at DESC LIMIT 500`, params);
    let pending = 0;
    if (access.role === 'Association Manager') pending = rows.filter((r) => r.status === 'Revision').length;
    else {
      const c = await query(`SELECT count(*)::int n FROM "Proposals" WHERE "status" = ANY($1)`, [myStages]);
      pending = c[0]?.n ?? 0;
    }
    return { rows, pending, myStages };
  },
});

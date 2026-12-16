import { z } from 'zod';
import { createEndpoint } from 'zitejs/backend';
import { query } from 'zitejs/db';
import { requireProposalAccess } from '../lib/proposals';
import { stagesOfRole } from '../lib/policy';

/** SQL fragment limiting rows to an approver's faculty / association. */
function scopeSql(access: { role: string; facultyId: string | null; associationId: string | null }, params: unknown[]) {
  if (access.role === 'Group Manager' && access.associationId) { params.push(access.associationId); return `p."associationId" = $${params.length}`; }
  if (access.role === 'Group Manager' || access.role === 'Faculty Dean') { params.push(access.facultyId ?? ''); return `p."facultyId" = $${params.length}`; }
  return null;
}

export default createEndpoint({
  description: 'Lists proposals for the signed-in user: "pending my approval" for approvers, drafts/returns for secretaries, with waiting time',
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
      where.push(`p."status" <> 'Draft'`);
      const s = scopeSql(access, params);
      if (s) where.push(s);
    }
    const myStages = access.role === 'Association Manager' ? [] : stagesOfRole(access.role);
    const inboxWhere = [...where];
    const inboxParams = [...params];
    if (access.role === 'Association Manager') inboxWhere.push(`p."status" IN ('Draft', 'Revision')`);
    else { inboxParams.push(myStages); inboxWhere.push(`p."status" = ANY($${inboxParams.length})`, `NOT p."locked"`); }
    const useInbox = input?.scope === 'inbox';
    const w = useInbox ? inboxWhere : where;
    const rows = await query(
      `SELECT p.id, p."number", p."kind", p."title", p."status", p."level", p."locked", p."academicYear", p."submittedAt", p."decidedAt",
              p.updated_at AS "updatedAt", p.created_at AS "createdAt", p."createdByEmail", a."name" AS "associationName", f."name" AS "facultyName",
              p."data"->>'startDate' AS "startDate",
              round(EXTRACT(EPOCH FROM (now() - COALESCE(p."stageEnteredAt", p."submittedAt", p.updated_at))) / 3600.0, 1) AS "waitingHours"
       FROM "Proposals" p LEFT JOIN "Associations" a ON a.id = p."associationId" LEFT JOIN "Faculties" f ON f.id = p."facultyId"
       ${w.length ? 'WHERE ' + w.join(' AND ') : ''}
       ORDER BY ${useInbox ? 'p."stageEnteredAt" ASC NULLS LAST' : 'p.updated_at DESC'} LIMIT 500`, useInbox ? inboxParams : params);
    const c = await query(`SELECT count(*)::int n FROM "Proposals" p ${inboxWhere.length ? 'WHERE ' + inboxWhere.join(' AND ') : ''}`, inboxParams);
    return { rows, pending: c[0]?.n ?? 0, myStages };
  },
});

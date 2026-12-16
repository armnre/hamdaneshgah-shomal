// Shared server helpers for reports, archive, ranking, decrees and certificates.
import { query } from 'zitejs/db';
import { ZiteError } from 'zitejs/backend';
import { getAccess, type Access } from './server';
import { canAccess } from './policy';
import { randomToken } from './policy';

export const bad = (msg: string, code = 'BAD_REQUEST'): never => {
  throw new ZiteError({ code, message: msg, userFacingMessage: msg });
};

export async function requireEntity(user: { id: string } | undefined, entity: string): Promise<Access> {
  if (!user) bad('ابتدا وارد شوید.', 'UNAUTHORIZED');
  const a = await getAccess(user!.id);
  if (!a || !canAccess(a.role, entity)) bad('شما به این بخش دسترسی ندارید.', 'FORBIDDEN');
  return a!;
}

export const isManager = (a: Access) => a.role === 'Association Manager';
export const canManageAll = (a: Access) => ['Super Admin', 'Associations Supervisor', 'Student Affairs Deputy'].includes(a.role);

/** Adds a WHERE clause restricting a proposals alias `p` to what this role may see. */
export function proposalScope(a: Access, params: unknown[], where: string[]) {
  if (a.role === 'Association Manager') { params.push(a.associationId ?? ''); where.push(`p."associationId" = $${params.length}`); }
  else if (a.role === 'Group Manager' && a.associationId) { params.push(a.associationId); where.push(`p."associationId" = $${params.length}`); }
  else if (a.role === 'Group Manager' || a.role === 'Faculty Dean') { params.push(a.facultyId ?? ''); where.push(`p."facultyId" = $${params.length}`); }
  if (!['Super Admin', 'Associations Supervisor', 'Association Manager'].includes(a.role)) where.push(`p."status" <> 'Draft'`);
}

/** Restricts an association-owned table (alias `t`) for a secretary to their own association. */
export function associationScope(a: Access, params: unknown[], where: string[], col = 't."associationId"') {
  if (a.role === 'Association Manager') { params.push(a.associationId ?? ''); where.push(`${col} = $${params.length}`); }
}

export const verifyCode = () => randomToken(9).replace(/[-_]/g, 'X').slice(0, 12).toUpperCase();

export async function sha256Hex(text: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Key indicators of one academic year — used by the archive snapshot and year-to-year comparison. */
export async function yearMetrics(year: string) {
  const r = await query(
    `SELECT count(*)::int AS "total",
            count(*) FILTER (WHERE "status" = 'Approved')::int AS "approved",
            count(*) FILTER (WHERE "status" = 'Rejected')::int AS "rejected",
            count(*) FILTER (WHERE "status" NOT IN ('Draft', 'Approved', 'Rejected'))::int AS "inProgress",
            COALESCE(sum("budget") FILTER (WHERE "status" = 'Approved'), 0)::float AS "approvedBudget",
            round(avg(EXTRACT(EPOCH FROM ("decidedAt" - "submittedAt")) / 86400.0) FILTER (WHERE "status" = 'Approved' AND "submittedAt" IS NOT NULL)::numeric, 1)::float AS "avgApprovalDays",
            count(DISTINCT "associationId") FILTER (WHERE "status" = 'Approved')::int AS "activeAssociations"
     FROM "Proposals" WHERE "academicYear" = $1 AND "status" <> 'Draft'`, [year]);
  const byKind = await query(`SELECT "kind", count(*)::int n FROM "Proposals" WHERE "academicYear" = $1 AND "status" = 'Approved' GROUP BY 1`, [year]);
  const byLevel = await query(`SELECT "level", count(*)::int n FROM "Proposals" WHERE "academicYear" = $1 AND "status" = 'Approved' GROUP BY 1`, [year]);
  return { ...r[0], byKind: Object.fromEntries(byKind.map((x) => [x.kind, x.n])), byLevel: Object.fromEntries(byLevel.map((x) => [x.level, x.n])) };
}

/** Locks every proposal of a year and stores its metrics snapshot. Idempotent. */
export async function lockYear(year: string, by: string | null, auto: boolean) {
  const metrics = await yearMetrics(year);
  // Unfinished drafts of a closed year are closed as rejected-by-expiry would lose data; keep them but lock too.
  const n = await query(`UPDATE "Proposals" SET "locked" = true, updated_at = now() WHERE "academicYear" = $1 AND NOT "locked" RETURNING id`, [year]);
  await query(
    `INSERT INTO "YearArchives" ("academicYear", "lockedBy", "auto", "metrics") VALUES ($1, $2, $3, $4::jsonb)
     ON CONFLICT ("academicYear") DO UPDATE SET "metrics" = EXCLUDED."metrics"`, [year, by, auto, JSON.stringify(metrics)]);
  return { locked: n.length, metrics };
}

export async function isYearLocked(year: string) {
  const r = await query(`SELECT 1 FROM "YearArchives" WHERE "academicYear" = $1`, [year]);
  return r.length > 0;
}

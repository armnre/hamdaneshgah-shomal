// Shared helpers for the proposal (official forms) endpoints.
import { query } from 'zitejs/db';
import { ZiteError } from 'zitejs/backend';
import { getAccess, type Access } from './server';
import { canAccess } from './policy';

export const fail = (msg: string, code = 'BAD_REQUEST'): never => {
  throw new ZiteError({ code, message: msg, userFacingMessage: msg });
};

export async function requireProposalAccess(user: { id: string } | undefined): Promise<Access> {
  if (!user) fail('ابتدا وارد شوید.', 'UNAUTHORIZED');
  const a = await getAccess(user!.id);
  if (!a || !canAccess(a.role, 'proposals')) fail('شما به کارتابل درخواست‌ها دسترسی ندارید.', 'FORBIDDEN');
  return a!;
}

export async function loadProposal(id: string, access: Access) {
  const rows = await query(
    `SELECT p.*, a."name" AS "associationName", a."logoUrl" AS "associationLogo"
     FROM "Proposals" p LEFT JOIN "Associations" a ON a.id = p."associationId" WHERE p.id = $1`, [id]);
  const p = rows[0];
  if (!p) fail('درخواست پیدا نشد.', 'NOT_FOUND');
  if (access.role === 'Association Manager' && p.associationId !== access.associationId) fail('این درخواست متعلق به انجمن شما نیست.', 'FORBIDDEN');
  return p;
}

export async function actorName(userId: string, email: string) {
  const r = await query(`SELECT u."name", m."label" FROM "ziteUsers" u LEFT JOIN "AdminMembers" m ON m."member" ? u.id WHERE u.id = $1`, [userId]);
  const label = r[0]?.label && !String(r[0].label).includes('@') ? String(r[0].label) : '';
  return label || String(r[0]?.name || '') || email;
}

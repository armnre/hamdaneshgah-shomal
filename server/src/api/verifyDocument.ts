import { z } from 'zod';
import { createEndpoint } from 'zitejs/backend';
import { query } from 'zitejs/db';

export default createEndpoint({
  description: 'Public verification of a signed decree or a certificate by its verification code (shows only what is printed on the document)',
  authenticated: false,
  inputSchema: z.object({ code: z.string().trim().min(6).max(20) }),
  outputSchema: z.any(),
  execute: async ({ input }) => {
    const code = input.code.toUpperCase();
    const d = await query(
      `SELECT d."number", d."personName", d."position", d."academicYear", d."status", d."signerName", d."signedAt", d."contentHash", a."name" AS "associationName"
       FROM "AssociationDecrees" d JOIN "Associations" a ON a.id = d."associationId" WHERE d."verifyCode" = $1`, [code]);
    if (d[0]) return { type: 'decree', valid: d[0].status === 'Signed', revoked: d[0].status === 'Revoked', doc: { ...d[0], contentHash: String(d[0].contentHash ?? '').slice(0, 16) } };
    const c = await query(
      `SELECT c."number", c."personName", c."role", c."academicYear", c."issuedAt", c."issuedByName", a."name" AS "associationName"
       FROM "Certificates" c JOIN "Associations" a ON a.id = c."associationId" WHERE c."verifyCode" = $1`, [code]);
    if (c[0]) return { type: 'certificate', valid: true, revoked: false, doc: c[0] };
    return { type: null, valid: false, revoked: false, doc: null };
  },
});

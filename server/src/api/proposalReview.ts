import { z } from 'zod';
import { createEndpoint } from 'zitejs/backend';
import { query } from 'zitejs/db';
import { audit } from '../lib/server';
import { actorName, fail, loadProposal, requireProposalAccess } from '../lib/proposals';
import { canReviewProposal, nextProposalStatus } from '../lib/policy';

export default createEndpoint({
  description: 'Records a reviewer decision (approve / return / reject) and advances the workflow',
  authenticated: true,
  inputSchema: z.object({
    id: z.string().min(1),
    decision: z.enum(['approve', 'return', 'reject']),
    note: z.string().trim().max(4000).optional().default(''),
    data: z.record(z.unknown()).optional().default({}),
  }),
  outputSchema: z.any(),
  execute: async ({ input, context }) => {
    const access = await requireProposalAccess(context.user);
    const p = await loadProposal(input.id, access);
    if (!canReviewProposal(access.role, p.status)) fail('این درخواست در مرحله‌ی بررسی شما نیست.', 'FORBIDDEN');
    if (input.decision !== 'approve' && !input.note) fail('دلیل بازگشت یا رد را بنویسید.');
    const json = JSON.stringify(input.data ?? {});
    if (json.length > 50_000) fail('حجم اطلاعات بیش از حد مجاز است.');
    const next = nextProposalStatus(p.kind, p.status, input.decision)!;
    // optimistic concurrency: only the reviewer who sees the current stage can move it
    const moved = await query(
      `UPDATE "Proposals" SET "status" = $3, "decidedAt" = CASE WHEN $3 IN ('Approved', 'Rejected') THEN now() ELSE "decidedAt" END, updated_at = now()
       WHERE id = $1 AND "status" = $2 RETURNING id`, [p.id, p.status, next]);
    if (!moved.length) fail('وضعیت این درخواست هم‌زمان تغییر کرده است؛ صفحه را تازه کنید.', 'CONFLICT');
    await query(
      `INSERT INTO "ProposalReviews" ("proposalId", "stage", "decision", "note", "data", "actorId", "actorEmail", "actorName", "actorRole")
       VALUES ($1, $2, $3, $4, $5::jsonb, $6, $7, $8, $9)`,
      [p.id, p.status, input.decision, input.note || null, json, context.user.id, context.user.email, await actorName(context.user.id, context.user.email), access.role]);
    await audit(context.user, `review:${input.decision}`, 'proposals', p.id, `${p.status} → ${next}`);
    return { status: next };
  },
});

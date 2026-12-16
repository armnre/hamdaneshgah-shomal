import { z } from 'zod';
import { createEndpoint } from 'zitejs/backend';
import { query } from 'zitejs/db';
import { audit } from '../lib/server';
import { actorName, fail, loadProposal, requireProposalAccess } from '../lib/proposals';
import { canReviewProposal, nextProposalStatus } from '../lib/policy';
import { hoursBetween, inScope } from '../lib/policy';
import { notifyStage } from '../lib/notify';

export default createEndpoint({
  description: 'Records an approver decision (approve / return with reason / reject) with name, date and comment, then notifies the next stage',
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
    if (p.locked) fail('این پرونده بایگانی و قفل شده است.', 'FORBIDDEN');
    if (!canReviewProposal(access.role, p.status)) fail('این درخواست در مرحله‌ی بررسی شما نیست.', 'FORBIDDEN');
    if (!inScope(access, p)) fail('این درخواست مربوط به دانشکده / گروه شما نیست.', 'FORBIDDEN');
    if (input.decision !== 'approve' && !input.note) fail('دلیل بازگشت یا رد را بنویسید.');
    const json = JSON.stringify(input.data ?? {});
    if (json.length > 50_000) fail('حجم اطلاعات بیش از حد مجاز است.');
    const next = nextProposalStatus(p.level ?? 'university', p.status, input.decision);
    if (!next) fail('مرحله‌ی بعدی این درخواست مشخص نیست.');
    // optimistic concurrency: the stage moves only if nobody moved it meanwhile; the form never skips a stage
    const moved = await query(
      `UPDATE "Proposals" SET "status" = $3, "stageEnteredAt" = now(),
         "decidedAt" = CASE WHEN $3 IN ('Approved', 'Rejected') THEN now() ELSE "decidedAt" END, updated_at = now()
       WHERE id = $1 AND "status" = $2 AND NOT "locked" RETURNING id`, [p.id, p.status, next]);
    if (!moved.length) fail('وضعیت این درخواست هم‌زمان تغییر کرده است؛ صفحه را تازه کنید.', 'CONFLICT');
    await query(
      `INSERT INTO "ProposalReviews" ("proposalId", "stage", "decision", "note", "data", "actorId", "actorEmail", "actorName", "actorRole", "waitHours")
       VALUES ($1, $2, $3, $4, $5::jsonb, $6, $7, $8, $9, $10)`,
      [p.id, p.status, input.decision, input.note || null, json, context.user.id, context.user.email, await actorName(context.user.id, context.user.email), access.role, hoursBetween(p.stageEnteredAt, new Date())]);
    await audit(context.user, `review:${input.decision}`, 'proposals', p.id, `${p.status} → ${next}`);
    await notifyStage(p.id).catch((e) => console.error('[notify]', e instanceof Error ? e.message : e));
    return { status: next };
  },
});

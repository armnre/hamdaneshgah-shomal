import { z } from 'zod';
import { createEndpoint } from 'zitejs/backend';
import { query } from 'zitejs/db';
import { fail, loadProposal, requireProposalAccess } from '../lib/proposals';
import { canReviewProposal, proposalEditable } from '../lib/policy';

export default createEndpoint({
  description: 'Returns one proposal with its full signature trail',
  authenticated: true,
  inputSchema: z.object({ id: z.string().min(1) }),
  outputSchema: z.any(),
  execute: async ({ input, context }) => {
    const access = await requireProposalAccess(context.user);
    const p = await loadProposal(input.id, access);
    if (p.status === 'Draft' && !['Association Manager', 'Super Admin', 'Associations Supervisor'].includes(access.role)) {
      fail('این درخواست هنوز ارسال نشده است.', 'FORBIDDEN');
    }
    const reviews = await query(`SELECT * FROM "ProposalReviews" WHERE "proposalId" = $1 ORDER BY created_at`, [p.id]);
    const canEdit = proposalEditable(p.status) && ['Association Manager', 'Super Admin', 'Associations Supervisor'].includes(access.role);
    return { proposal: p, reviews, canEdit, canReview: canReviewProposal(access.role, p.status), role: access.role };
  },
});

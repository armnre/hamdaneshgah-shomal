import { z } from 'zod';
import { createEndpoint } from 'zitejs/backend';
import { query } from 'zitejs/db';
import { audit } from '../lib/server';
import { fail, loadProposal, requireProposalAccess } from '../lib/proposals';

export default createEndpoint({
  description: 'Deletes a proposal that is still a draft',
  authenticated: true,
  inputSchema: z.object({ id: z.string().min(1) }),
  outputSchema: z.any(),
  execute: async ({ input, context }) => {
    const access = await requireProposalAccess(context.user);
    if (!['Association Manager', 'Super Admin', 'Associations Supervisor'].includes(access.role)) fail('اجازه‌ی حذف ندارید.', 'FORBIDDEN');
    const p = await loadProposal(input.id, access);
    if (p.status !== 'Draft') fail('فقط پیش‌نویس‌ها قابل حذف‌اند.');
    await query(`DELETE FROM "Proposals" WHERE id = $1`, [p.id]);
    await audit(context.user, 'delete', 'proposals', p.id, String(p.title));
    return { ok: true };
  },
});

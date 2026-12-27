'use server';

import { z } from 'zod';
import { BILLING_INTERVALS } from '@/config/billing';
import { modules } from '@/config/modules';
import { AppError } from '@/lib/api-error';
import type { AuthSession } from '@/lib/auth';
import { createCheckoutUrl, createPortalUrl } from '@/lib/billing';
import { createAction } from '@/lib/safe-action';
import { canManageWorkspace, getWorkspace } from '@/lib/workspace';

async function requireBillingAccess(session: AuthSession) {
  if (!modules.billing) throw new AppError('Disabled', 404, 'NOT_FOUND');
  const workspace = await getWorkspace(session);
  if (!canManageWorkspace(workspace)) throw new AppError('Forbidden', 403, 'FORBIDDEN');
  return workspace;
}

export const createCheckoutAction = createAction(
  {
    schema: z.object({ interval: z.enum(BILLING_INTERVALS) }),
    requireAuth: true,
    name: 'createCheckout',
  },
  async ({ interval }, { session }) => ({
    url: await createCheckoutUrl(await requireBillingAccess(session), session.user.email, interval),
  }),
);

export const createPortalAction = createAction(
  { schema: z.object({}), requireAuth: true, name: 'createPortal' },
  async (_input, { session }) => ({
    url: await createPortalUrl(await requireBillingAccess(session)),
  }),
);

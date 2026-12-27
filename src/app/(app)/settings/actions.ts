'use server';

import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import { z } from 'zod';

import { AppError } from '@/lib/api-error';
import { API_KEY_PERMISSIONS } from '@/lib/api-keys';
import { recordAudit } from '@/lib/audit';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { createAction } from '@/lib/safe-action';

/** Takes the session id, so that session tokens never have to reach the browser. */
export const revokeSessionAction = createAction(
  { schema: z.object({ id: z.string() }), requireAuth: true, name: 'revokeSession' },
  async ({ id }, { session }) => {
    const target = await prisma.session.findFirst({ where: { id, userId: session.user.id } });
    if (!target) throw new AppError('Session not found', 404, 'NOT_FOUND');
    await auth.api.revokeSession({ body: { token: target.token }, headers: await headers() });
    revalidatePath('/settings');
  },
);

export const createApiKeyAction = createAction(
  {
    schema: z.object({
      name: z.string().trim().min(1).max(32),
      access: z.enum(['read', 'write']),
    }),
    requireAuth: true,
    name: 'createApiKey',
  },
  async ({ name, access }, { session }) => {
    // Permissions can only be set from the server, hence an action rather than the auth client.
    const apiKey = await auth.api.createApiKey({
      body: { name, userId: session.user.id, permissions: API_KEY_PERMISSIONS[access] },
    });
    await recordAudit({
      action: 'api_key.created',
      actorId: session.user.id,
      targetId: apiKey.id,
      metadata: { name, access },
    });
    revalidatePath('/settings');
    return { key: apiKey.key };
  },
);

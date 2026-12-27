'use server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { createAction } from '@/lib/safe-action';

const endpoint = z
  .url()
  .max(2048)
  .refine((value) => {
    const url = new URL(value);
    return (
      url.protocol === 'https:' &&
      !url.port &&
      !url.username &&
      !url.password &&
      ['fcm.googleapis.com', 'updates.push.services.mozilla.com', 'web.push.apple.com'].includes(
        url.hostname,
      )
    );
  });

export const subscribeAction = createAction(
  {
    requireAuth: true,
    name: 'subscribePush',
    schema: z.object({
      endpoint,
      keys: z.object({ auth: z.base64url().length(22), p256dh: z.base64url().length(87) }),
    }),
  },
  async ({ endpoint, keys }, { session }) => {
    const userId = session.user.id;
    await prisma.pushSubscription.upsert({
      where: { endpoint },
      create: { endpoint, userId, ...keys },
      update: { userId, ...keys },
    });
  },
);

export const unsubscribeAction = createAction(
  { requireAuth: true, name: 'unsubscribePush', schema: z.object({ endpoint }) },
  async ({ endpoint }, { session }) => {
    await prisma.pushSubscription.deleteMany({ where: { endpoint, userId: session.user.id } });
  },
);

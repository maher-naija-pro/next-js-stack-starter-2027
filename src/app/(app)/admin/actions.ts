'use server';

import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import { z } from 'zod';

import { AppError } from '@/lib/api-error';
import { recordAudit } from '@/lib/audit';
import { auth } from '@/lib/auth';
import { FLAG_KEYS } from '@/lib/flags';
import { notify } from '@/lib/notifications';
import { prisma } from '@/lib/prisma';
import { createAction } from '@/lib/safe-action';

// User operations go through Better Auth, which checks the role again and writes the audit log
// (src/lib/auth-hooks.ts).

const DAY_SECONDS = 24 * 60 * 60;

/** An admin cannot lock themselves out by mistake. */
function refuseSelf(userId: string, currentUserId: string) {
  if (userId === currentUserId) throw new AppError('Forbidden', 403, 'FORBIDDEN');
}

export const setRoleAction = createAction(
  {
    schema: z.object({ userId: z.string(), role: z.enum(['user', 'support', 'admin']) }),
    requireAuth: true,
    requireAdmin: true,
    name: 'setRole',
  },
  async ({ userId, role }, { session }) => {
    refuseSelf(userId, session.user.id);
    await auth.api.setRole({ body: { userId, role }, headers: await headers() });
    await notify(userId, 'account.role_changed', { role });
    revalidatePath('/admin');
  },
);

export const banUserAction = createAction(
  {
    schema: z.object({
      userId: z.string(),
      reason: z.string().trim().max(200).optional(),
      days: z.number().int().positive().max(3650).nullable(),
    }),
    requireAuth: true,
    requireAdmin: true,
    name: 'banUser',
  },
  async ({ userId, reason, days }) => {
    await auth.api.banUser({
      body: {
        userId,
        banReason: reason || undefined,
        banExpiresIn: days ? days * DAY_SECONDS : undefined,
      },
      headers: await headers(),
    });
    revalidatePath('/admin');
  },
);

const userSchema = z.object({ userId: z.string() });

export const unbanUserAction = createAction(
  { schema: userSchema, requireAuth: true, requireAdmin: true, name: 'unbanUser' },
  async ({ userId }) => {
    await auth.api.unbanUser({ body: { userId }, headers: await headers() });
    revalidatePath('/admin');
  },
);

export const revokeUserSessionsAction = createAction(
  { schema: userSchema, requireAuth: true, requireAdmin: true, name: 'revokeUserSessions' },
  async ({ userId }) => {
    await auth.api.revokeUserSessions({ body: { userId }, headers: await headers() });
  },
);

export const setErrorResolvedAction = createAction(
  {
    schema: z.object({ id: z.uuid(), resolved: z.boolean() }),
    requireAuth: true,
    requireAdmin: true,
    name: 'setErrorResolved',
  },
  async ({ id, resolved }) => {
    await prisma.errorLog.update({
      where: { id },
      data: { resolvedAt: resolved ? new Date() : null },
    });
    revalidatePath('/admin/errors');
  },
);

export const saveFlagAction = createAction(
  {
    schema: z.object({
      key: z.enum(FLAG_KEYS),
      enabled: z.boolean(),
      rolloutPercent: z.number().int().min(0).max(100),
    }),
    requireAuth: true,
    requireAdmin: true,
    name: 'saveFlag',
  },
  async ({ key, ...state }, { session }) => {
    await prisma.featureFlag.upsert({ where: { key }, create: { key, ...state }, update: state });
    await recordAudit({
      action: 'admin.flag_changed',
      actorId: session.user.id,
      targetType: 'flag',
      targetId: key,
      metadata: state,
    });
    // Flags can affect any page.
    revalidatePath('/', 'layout');
  },
);

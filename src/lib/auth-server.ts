import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';

import { AppError } from '@/lib/api-error';
import { type AuthSession, type AuthUser, auth } from '@/lib/auth';

export type AppRole = 'user' | 'support' | 'admin';

export function isAdmin(user: Pick<AuthUser, 'role'> | null | undefined): boolean {
  return user?.role === 'admin';
}

/** Support agents answer tickets, without any other administration right. */
export function isSupportStaff(user: Pick<AuthUser, 'role'> | null | undefined): boolean {
  return isAdmin(user) || user?.role === 'support';
}

/** Memoized per request: layouts, pages and flags all need the session. */
export const getServerSession = cache(async (): Promise<AuthSession | null> => {
  return auth.api.getSession({
    headers: await headers(),
  });
});

export async function requireAuth(callbackUrl: string = '/dashboard'): Promise<AuthSession> {
  const session = await getServerSession();
  if (!session) {
    // The callbackUrl also tells the proxy that this session cookie is stale (see src/proxy.ts).
    redirect(`/login?callbackUrl=${encodeURIComponent(callbackUrl)}`);
  }
  return session;
}

/** Same as `requireAuth` for route handlers: responds 401 instead of redirecting. */
export async function requireApiSession(): Promise<AuthSession> {
  const session = await getServerSession();
  if (!session) throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
  return session;
}

export async function requireRole(role: AppRole, redirectTo: string = '/dashboard') {
  const session = await requireAuth();
  const allowed =
    role === 'admin'
      ? isAdmin(session.user)
      : role === 'support'
        ? isSupportStaff(session.user)
        : true;
  if (!allowed) {
    redirect(redirectTo);
  }
  return session;
}

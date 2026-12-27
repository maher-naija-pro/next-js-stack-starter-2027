import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { authEnabled, databaseEnabled, isRouteAvailable } from '@/config/features';
import { proxy } from '@/proxy';

const { findUnique } = vi.hoisted(() => ({ findUnique: vi.fn(async () => null) }));
vi.mock('@/lib/prisma', () => ({ prisma: { maintenance: { findUnique } } }));

function configure(values: { VERCEL?: string; DATABASE_ENABLED?: string; AUTH_ENABLED?: string }) {
  for (const key of ['VERCEL', 'DATABASE_ENABLED', 'AUTH_ENABLED'] as const) {
    vi.stubEnv(key, values[key] ?? '');
  }
}

beforeEach(() => findUnique.mockClear());
afterEach(() => vi.unstubAllEnvs());

describe('database and authentication switches', () => {
  it.each([
    [{}, true, true],
    [{ VERCEL: '1' }, false, false],
    [{ VERCEL: '1', DATABASE_ENABLED: 'true' }, true, false],
    [{ VERCEL: '1', DATABASE_ENABLED: 'true', AUTH_ENABLED: 'true' }, true, true],
    // Better Auth stores its sessions in the database.
    [{ VERCEL: '1', AUTH_ENABLED: 'true' }, false, false],
    [{ DATABASE_ENABLED: 'false' }, false, false],
    [{ AUTH_ENABLED: 'false' }, true, false],
  ])('%j', (values, database, auth) => {
    configure(values);
    expect([databaseEnabled(), authEnabled()]).toEqual([database, auth]);
  });

  it('keeps public tracking when only authentication is off', () => {
    configure({ AUTH_ENABLED: 'false' });
    expect(isRouteAvailable('/api/track')).toBe(true);
    expect(isRouteAvailable('/login')).toBe(false);
  });

  it('serves public pages and hides the application without any query', async () => {
    configure({ VERCEL: '1' });
    const status = async (path: string) => {
      // A cookie left by an earlier deployment must not matter.
      const headers = { cookie: 'better-auth.session_token=old' };
      return (await proxy(new NextRequest(`https://example.org${path}`, { headers }))).status;
    };
    for (const path of [
      '/',
      '/blog',
      '/docs/features/files',
      '/api-docs',
      '/api/openapi.json',
      '/privacy',
      '/api/health/live',
    ]) {
      expect(await status(path), path).toBe(200);
    }
    for (const path of [
      '/login',
      '/dashboard',
      '/admin/flags',
      '/api/auth/get-session',
      '/api/v1/items',
    ]) {
      expect(await status(path), path).toBe(404);
    }
    expect(findUnique).not.toHaveBeenCalled();
  });
});

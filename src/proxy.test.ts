import { NextRequest } from 'next/server';
import { describe, expect, it, vi } from 'vitest';

import { proxy } from '@/proxy';

vi.mock('@/lib/prisma', () => ({ prisma: { maintenance: { findUnique: async () => null } } }));

describe('Next.js 16 proxy route protection', () => {
  it('redirects unauthenticated requests on /dashboard to /login with callbackUrl', async () => {
    const req = new NextRequest('http://localhost:5002/dashboard?filter=open');
    const res = await proxy(req);

    expect(res.status).toBe(307);
    expect(res.headers.get('location')).toBe(
      'http://localhost:5002/login?callbackUrl=%2Fdashboard%3Ffilter%3Dopen',
    );
  });

  it('allows authenticated requests with session cookie through to /dashboard', async () => {
    const req = new NextRequest('http://localhost:5002/dashboard', {
      headers: { cookie: 'better-auth.session_token=valid-token' },
    });
    const res = await proxy(req);
    expect(res.headers.get('x-request-id')).toBeTruthy();
    expect(res.headers.get('x-middleware-request-x-request-id')).toBe(
      res.headers.get('x-request-id'),
    );

    expect(res.status).toBe(200);
    expect(res.headers.get('location')).toBeNull();
  });

  it('redirects authenticated users away from /login to /dashboard', async () => {
    const req = new NextRequest('http://localhost:5002/login', {
      headers: { cookie: 'better-auth.session_token=valid-token' },
    });
    const res = await proxy(req);

    expect(res.status).toBe(307);
    expect(res.headers.get('location')).toBe('http://localhost:5002/dashboard');
  });

  it('lets a visitor with a stale session cookie reach /login instead of looping', async () => {
    const req = new NextRequest('http://localhost:5002/login?callbackUrl=%2Fdashboard', {
      headers: { cookie: 'better-auth.session_token=revoked-token' },
    });

    expect((await proxy(req)).status).toBe(200);
  });
});

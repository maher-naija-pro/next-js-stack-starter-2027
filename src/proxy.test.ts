import { NextRequest } from 'next/server';
import { describe, expect, it } from 'vitest';

import { proxy } from '@/proxy';

describe('Next.js 16 proxy route protection', () => {
  it('redirects unauthenticated requests on /dashboard to /login with callbackUrl', () => {
    const req = new NextRequest('http://localhost:5002/dashboard?filter=open');
    const res = proxy(req);

    expect(res.status).toBe(307);
    expect(res.headers.get('location')).toBe(
      'http://localhost:5002/login?callbackUrl=%2Fdashboard%3Ffilter%3Dopen',
    );
  });

  it('allows authenticated requests with session cookie through to /dashboard', () => {
    const req = new NextRequest('http://localhost:5002/dashboard', {
      headers: { cookie: 'better-auth.session_token=valid-token' },
    });
    const res = proxy(req);

    expect(res.status).toBe(200);
    expect(res.headers.get('location')).toBeNull();
  });

  it('redirects authenticated users away from /login to /dashboard', () => {
    const req = new NextRequest('http://localhost:5002/login', {
      headers: { cookie: 'better-auth.session_token=valid-token' },
    });
    const res = proxy(req);

    expect(res.status).toBe(307);
    expect(res.headers.get('location')).toBe('http://localhost:5002/dashboard');
  });

  it('lets a visitor with a stale session cookie reach /login instead of looping', () => {
    const req = new NextRequest('http://localhost:5002/login?callbackUrl=%2Fdashboard', {
      headers: { cookie: 'better-auth.session_token=revoked-token' },
    });

    expect(proxy(req).status).toBe(200);
  });
});

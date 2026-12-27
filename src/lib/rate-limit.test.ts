import { RateLimiterMemory } from 'rate-limiter-flexible';
import { describe, expect, it } from 'vitest';

import { checkRateLimit, getClientIp } from '@/lib/rate-limit';

describe('rate-limit', () => {
  it('uses the entry added by the trusted proxy, not the one the client can forge', () => {
    const forwarded = new Request('http://localhost/api/test', {
      headers: { 'x-forwarded-for': '1.2.3.4, 203.0.113.10' },
    });
    expect(getClientIp(forwarded)).toBe('203.0.113.10');
  });

  it('falls back to loopback without proxy headers', () => {
    const fallback = new Request('http://localhost/api/test');
    expect(getClientIp(fallback)).toBe('127.0.0.1');
  });

  it('blocks requests once points are exhausted', async () => {
    const limiter = new RateLimiterMemory({ points: 2, duration: 60 });

    const first = await checkRateLimit('client-1', limiter);
    const second = await checkRateLimit('client-1', limiter);
    const third = await checkRateLimit('client-1', limiter);

    expect(first.allowed).toBe(true);
    expect(first.remaining).toBe(1);
    expect(second.allowed).toBe(true);
    expect(second.remaining).toBe(0);
    expect(third.allowed).toBe(false);
    expect(third.retryAfterSeconds).toBeGreaterThanOrEqual(1);
  });
});

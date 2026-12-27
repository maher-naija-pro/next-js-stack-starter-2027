import { RateLimiterMemory, type RateLimiterRes } from 'rate-limiter-flexible';

import { env } from '@/lib/env';

export type RateLimitResult = {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
};

/**
 * In-process rate limiters suitable for single-instance self-hosted deployments.
 * Upgrade path: swap `RateLimiterMemory` for `RateLimiterPostgres` reusing `DATABASE_URL`
 * when scaling across multiple replicas.
 */
export const apiRateLimiter = new RateLimiterMemory({
  points: 60,
  duration: 60,
  keyPrefix: 'api',
});

/** Sensitive auth endpoints, keyed by endpoint and IP (enforced in src/lib/auth-hooks.ts). */
export const authRateLimiter = new RateLimiterMemory({
  points: Number(env.AUTH_RATE_LIMIT_PER_MINUTE ?? 10),
  duration: 60,
  keyPrefix: 'auth',
});

/** Public forms and uploads. */
export const formRateLimiter = new RateLimiterMemory({
  points: 5,
  duration: 60,
  keyPrefix: 'form',
});

/**
 * Each trusted proxy appends the address it saw to X-Forwarded-For, so the client is the Nth
 * entry from the right. Entries further left are sent by the client and can be forged.
 */
export function getClientIp(request: { headers: Headers }): string {
  const forwarded = request.headers
    .get('x-forwarded-for')
    ?.split(',')
    .map((entry) => entry.trim())
    .filter(Boolean);
  if (forwarded?.length) {
    const hops = Number(env.TRUSTED_PROXY_HOPS ?? 1);
    return forwarded[Math.max(0, forwarded.length - hops)] as string;
  }
  return request.headers.get('x-real-ip') ?? '127.0.0.1';
}

export async function checkRateLimit(
  key: string,
  limiter: RateLimiterMemory = apiRateLimiter,
): Promise<RateLimitResult> {
  try {
    const res = await limiter.consume(key, 1);
    return {
      allowed: true,
      remaining: res.remainingPoints,
      retryAfterSeconds: 0,
    };
  } catch (rejected) {
    const res = rejected as RateLimiterRes;
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((res.msBeforeNext ?? 1000) / 1000)),
    };
  }
}

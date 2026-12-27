import { apiError, apiOk } from '@/lib/api-error';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';

export async function GET(request: Request) {
  const ip = getClientIp(request);
  const limit = await checkRateLimit(ip);

  if (!limit.allowed) {
    return apiError('Too many requests', 429, undefined, {
      'Retry-After': String(limit.retryAfterSeconds),
    });
  }

  return apiOk(
    { message: 'Hello from the API route' },
    {
      headers: {
        'X-RateLimit-Remaining': String(limit.remaining),
      },
    },
  );
}

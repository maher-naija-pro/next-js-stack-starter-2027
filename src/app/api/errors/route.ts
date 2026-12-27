import { z } from 'zod';

import { apiError, handleApiError } from '@/lib/api-error';
import { captureError } from '@/lib/error-log';
import { checkRateLimit, formRateLimiter, getClientIp } from '@/lib/rate-limit';

const clientErrorSchema = z.object({
  name: z.string().max(100),
  message: z.string().max(2000),
  stack: z.string().max(20_000).optional(),
  path: z.string().max(300).optional(),
});

/** Receives browser errors from the error boundaries (src/lib/report-client-error.ts). */
export async function POST(request: Request) {
  try {
    const limit = await checkRateLimit(`errors:${getClientIp(request)}`, formRateLimiter);
    if (!limit.allowed) return apiError('Too many requests', 429);

    const { name, message, stack, path } = clientErrorSchema.parse(await request.json());
    const error = new Error(message);
    error.name = name;
    error.stack = stack;
    await captureError(error, { source: 'client', path });
    return new Response(null, { status: 204 });
  } catch (error) {
    return handleApiError(error, { path: '/api/errors' });
  }
}

import { describe, expect, it } from 'vitest';
import { z } from 'zod';

import { AppError, apiError, apiOk, handleApiError } from '@/lib/api-error';

describe('api-error helpers', () => {
  it('returns 200 JSON from apiOk', async () => {
    const res = apiOk({ ok: true });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
  });

  it('returns structured JSON error from apiError', async () => {
    const res = apiError('Not found', 404, { resource: 'item' });
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: 'Not found', details: { resource: 'item' } });
  });

  it('maps ZodError to HTTP 400 with issues', async () => {
    const parsed = z.object({ email: z.email() }).safeParse({ email: 'bad' });
    expect(parsed.success).toBe(false);
    if (!parsed.success) {
      const res = handleApiError(parsed.error);
      expect(res.status).toBe(400);
      const body = await res.json();
      expect(body.error).toBe('Validation failed');
      expect(body.details.issues[0].path).toBe('email');
    }
  });

  it('maps AppError to its custom status code', async () => {
    const res = handleApiError(new AppError('Forbidden', 403, 'FORBIDDEN'));
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ error: 'Forbidden', details: { code: 'FORBIDDEN' } });
  });

  it('maps unexpected errors to HTTP 500 without leaking internals', async () => {
    const res = handleApiError(new Error('Database password leaked'));
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: 'Internal server error' });
  });
});

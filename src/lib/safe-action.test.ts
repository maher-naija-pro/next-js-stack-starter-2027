import { beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

const mockGetServerSession = vi.fn();

vi.mock('@/lib/auth-server', () => ({
  getServerSession: () => mockGetServerSession(),
  isAdmin: (user: { role?: string | null } | null | undefined) => user?.role === 'admin',
}));

import { AppError } from '@/lib/api-error';
import { captureError } from '@/lib/error-log';
import { createAction } from '@/lib/safe-action';

describe('createAction', () => {
  beforeEach(() => {
    mockGetServerSession.mockReset();
  });

  it('returns structured fieldErrors when Zod validation fails', async () => {
    const action = createAction(
      { schema: z.object({ title: z.string().min(3) }) },
      async (input) => input.title,
    );

    const result = await action({ title: 'hi' });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.fieldErrors?.title).toBeDefined();
    }
  });

  it('blocks unauthenticated calls when requireAuth is true', async () => {
    mockGetServerSession.mockResolvedValueOnce(null);

    const action = createAction(
      { schema: z.object({ id: z.string() }), requireAuth: true },
      async (input) => input.id,
    );

    const result = await action({ id: '123' });
    expect(result).toEqual({
      ok: false,
      error: 'You must be signed in to perform this action.',
    });
  });

  it('blocks non-admin users when requireAdmin is true', async () => {
    mockGetServerSession.mockResolvedValueOnce({
      user: { id: 'u1', email: 'u@example.com', role: 'user' },
      session: { id: 's1', token: 'tok' },
    });

    const action = createAction(
      { schema: z.object({ id: z.string() }), requireAuth: true, requireAdmin: true },
      async (input) => input.id,
    );

    const result = await action({ id: '123' });
    expect(result).toEqual({
      ok: false,
      error: 'You do not have permission to perform this action.',
    });
  });

  it('returns ok: true with handler data when authorized and valid', async () => {
    mockGetServerSession.mockResolvedValueOnce({
      user: { id: 'u1', email: 'admin@example.com', role: 'admin' },
      session: { id: 's1', token: 'tok' },
    });

    const action = createAction(
      { schema: z.object({ count: z.number() }), requireAuth: true, requireAdmin: true },
      async (input, { session }) => ({ count: input.count * 2, actor: session.user.id }),
    );

    const result = await action({ count: 5 });
    expect(result).toEqual({ ok: true, data: { count: 10, actor: 'u1' } });
  });

  it('translates AppError codes and hides unexpected errors', async () => {
    const schema = z.object({});
    const expected = createAction({ schema }, async () => {
      throw new AppError('Raw text', 409, 'ALREADY_SUBSCRIBED');
    });
    expect(await expected({})).toEqual({
      ok: false,
      error: 'This workspace already has a subscription.',
    });
    expect(captureError).not.toHaveBeenCalled();

    const unexpected = createAction({ schema }, async () => {
      throw new Error('connect ECONNREFUSED 10.0.0.5:5432');
    });
    expect(await unexpected({})).toEqual({
      ok: false,
      error: 'Something went wrong. Please try again.',
    });
    expect(captureError).toHaveBeenCalledOnce();
  });
});

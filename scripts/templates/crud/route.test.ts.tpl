import { describe, expect, it, vi } from 'vitest';
import { prisma } from '@/lib/prisma';
import { POST } from './route';

vi.mock('@/lib/auth-server', () => ({ requireApiSession: async () => ({ user: { id: 'owner' } }) }));
vi.mock('@/lib/prisma', () => ({ prisma: { __delegate__: { create: vi.fn().mockResolvedValue({}) } } }));

const valid = __sample__;
const send = (body: object) =>
  POST(
    new Request('http://localhost/api/__slug__', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    }),
  );

describe('__Model__', () => {
  it('rejects a blank __main__', async () => {
    expect((await send({ ...valid, __main__: ' ' })).status).toBe(400);
    expect(prisma.__delegate__.create).not.toHaveBeenCalled();
  });
  it('uses the authenticated owner', async () => {
    expect((await send({ ...valid, userId: 'other' })).status).toBe(201);
    expect(prisma.__delegate__.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ userId: 'owner', __main__: valid.__main__ }),
    });
  });
});

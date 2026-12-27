import { solveChallenge } from 'altcha-lib';
import { deriveKey } from 'altcha-lib/algorithms/pbkdf2';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const createMany = vi.hoisted(() => vi.fn());
vi.mock('@/lib/prisma', () => ({ prisma: { usedChallenge: { createMany } } }));
vi.mock('@/lib/env', () => ({ env: { BETTER_AUTH_SECRET: 'unit-test-secret-0123456789' } }));

import { createCaptchaChallenge, verifyCaptcha } from '@/lib/captcha';

const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64');

describe('captcha', () => {
  beforeEach(() => createMany.mockReset().mockResolvedValue({ count: 1 }));

  it('accepts a solved challenge once', async () => {
    const challenge = await createCaptchaChallenge();
    const solution = await solveChallenge({ challenge, deriveKey });
    const payload = encode({ challenge, solution });

    expect(await verifyCaptcha(payload)).toBe(true);
    createMany.mockResolvedValue({ count: 0 });
    expect(await verifyCaptcha(payload)).toBe(false);
  }, 20_000);

  it('rejects missing, malformed and unsolved payloads', async () => {
    const challenge = await createCaptchaChallenge();
    expect(await verifyCaptcha(null)).toBe(false);
    expect(await verifyCaptcha('not base64 json')).toBe(false);
    expect(await verifyCaptcha(encode({ challenge }))).toBe(false);
    expect(
      await verifyCaptcha(encode({ challenge, solution: { counter: 1, derivedKey: '00' } })),
    ).toBe(false);
    expect(createMany).not.toHaveBeenCalled();
  });
});

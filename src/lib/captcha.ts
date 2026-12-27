import { createHmac } from 'node:crypto';
import { createChallenge, type Payload, randomInt, verifySolution } from 'altcha-lib';
import { deriveKey } from 'altcha-lib/algorithms/pbkdf2';

import { env } from '@/lib/env';
import { prisma } from '@/lib/prisma';

/** Request header carrying the ALTCHA payload on Better Auth endpoints. */
export const CAPTCHA_HEADER = 'x-altcha';

const CHALLENGE_TTL_MS = 10 * 60 * 1000;

function getSecrets() {
  const root = env.ALTCHA_HMAC_KEY ?? env.BETTER_AUTH_SECRET ?? '';
  const derive = (label: string) => createHmac('sha256', root).update(label).digest('hex');
  return {
    hmacSignatureSecret: derive('altcha:challenge'),
    hmacKeySignatureSecret: derive('altcha:key'),
  };
}

export function createCaptchaChallenge() {
  return createChallenge({
    algorithm: 'PBKDF2/SHA-256',
    cost: 5_000,
    // The client tries counters from 0 until it finds this one.
    counter: randomInt(2_000, 1_000),
    deriveKey,
    expiresAt: new Date(Date.now() + CHALLENGE_TTL_MS),
    ...getSecrets(),
  });
}

function decodePayload(raw: string): Payload | null {
  try {
    const payload = JSON.parse(Buffer.from(raw, 'base64').toString('utf8')) as Payload;
    return payload?.challenge?.signature && payload.solution ? payload : null;
  } catch {
    return null;
  }
}

/** Checks a solved challenge and burns it, so that each solution is accepted only once. */
export async function verifyCaptcha(raw: string | null | undefined): Promise<boolean> {
  const payload = raw ? decodePayload(raw) : null;
  if (!payload) return false;

  try {
    const { verified } = await verifySolution({
      challenge: payload.challenge,
      solution: payload.solution,
      deriveKey,
      ...getSecrets(),
    });
    if (!verified) return false;
  } catch {
    return false;
  }

  const { count } = await prisma.usedChallenge.createMany({
    data: {
      id: payload.challenge.signature as string,
      expiresAt: new Date(Date.now() + CHALLENGE_TTL_MS),
    },
    skipDuplicates: true,
  });
  return count === 1;
}

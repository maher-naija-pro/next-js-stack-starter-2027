'use server';

import { headers } from 'next/headers';
import { z } from 'zod';

import { AppError } from '@/lib/api-error';
import { verifyCaptcha } from '@/lib/captcha';
import { logger } from '@/lib/logger';
import { checkRateLimit, formRateLimiter, getClientIp } from '@/lib/rate-limit';
import { createAction } from '@/lib/safe-action';

const contactSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.email(),
  captcha: z.string(),
});

export const submitContactAction = createAction(
  {
    schema: contactSchema,
    name: 'submitContact',
  },
  async (input) => {
    const ip = getClientIp({ headers: await headers() });
    const limit = await checkRateLimit(`contact:${ip}`, formRateLimiter);
    if (!limit.allowed) throw new AppError('Too many requests', 429, 'TOO_MANY_REQUESTS');
    if (!(await verifyCaptcha(input.captcha))) {
      throw new AppError('Captcha failed', 400, 'CAPTCHA_FAILED');
    }

    logger.info({ name: input.name, email: input.email }, 'Contact form submitted');
    return { receivedAt: new Date().toISOString() };
  },
);

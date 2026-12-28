import { createEnv } from '@t3-oss/env-nextjs';
import { z } from 'zod';

import { authEnabled, databaseEnabled } from '@/config/features';

const booleanString = z.enum(['true', 'false']).transform((value) => value === 'true');

export const env = createEnv({
  server: {
    DATABASE_ENABLED: booleanString.optional(),
    AUTH_ENABLED: booleanString.optional(),
    DATABASE_URL: databaseEnabled() ? z.url() : z.url().optional(),
    BETTER_AUTH_SECRET: authEnabled()
      ? z.string().min(16, 'BETTER_AUTH_SECRET must be at least 16 characters')
      : z.string().min(16).optional(),
    BETTER_AUTH_URL: z.url().default('http://localhost:5002'),
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    LOG_LEVEL: z
      .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
      .default('info'),
    EMAIL_FROM: z.string().min(1).default('noreply@example.com'),
    RESEND_API_KEY: z.string().min(1).optional(),
    GITHUB_CLIENT_ID: z.string().min(1).optional(),
    GITHUB_CLIENT_SECRET: z.string().min(1).optional(),
    GOOGLE_CLIENT_ID: z.string().min(1).optional(),
    GOOGLE_CLIENT_SECRET: z.string().min(1).optional(),
    // Defaults to "required as soon as an email provider is configured" (see src/lib/auth.ts).
    REQUIRE_EMAIL_VERIFICATION: booleanString.optional(),
    ALTCHA_HMAC_KEY: z.string().min(16).optional(),
    AUTH_RATE_LIMIT_PER_MINUTE: z.coerce.number().int().positive().default(10),
    TRUSTED_PROXY_HOPS: z.coerce.number().int().positive().default(1),
    JOBS_WORKER_ENABLED: booleanString.default(true),
    TRASH_RETENTION_DAYS: z.coerce.number().int().min(1).max(3650).default(30),
    STORAGE_DIR: z.string().min(1).default('./storage'),
    MAX_UPLOAD_MB: z.coerce.number().positive().default(10),
    STRIPE_SECRET_KEY: z.string().min(1).optional(),
    STRIPE_WEBHOOK_SECRET: z.string().min(1).optional(),
    STRIPE_PRICE_PRO_MONTHLY: z.string().min(1).optional(),
    STRIPE_PRICE_PRO_YEARLY: z.string().min(1).optional(),
    EMBEDDINGS_API_KEY: z.string().min(1).optional(),
    EMBEDDINGS_API_URL: z.url().default('https://api.openai.com/v1'),
    EMBEDDINGS_MODEL: z.string().min(1).default('text-embedding-3-small'),
  },
  client: {
    NEXT_PUBLIC_APP_URL: z.url().default('http://localhost:5002'),
    NEXT_PUBLIC_APP_NAME: z.string().min(1).default('Stack 2027'),
  },
  runtimeEnv: {
    DATABASE_ENABLED: process.env.DATABASE_ENABLED,
    AUTH_ENABLED: process.env.AUTH_ENABLED,
    DATABASE_URL: process.env.DATABASE_URL,
    BETTER_AUTH_SECRET: process.env.BETTER_AUTH_SECRET,
    BETTER_AUTH_URL: process.env.BETTER_AUTH_URL,
    NODE_ENV: process.env.NODE_ENV,
    LOG_LEVEL: process.env.LOG_LEVEL,
    EMAIL_FROM: process.env.EMAIL_FROM,
    RESEND_API_KEY: process.env.RESEND_API_KEY,
    GITHUB_CLIENT_ID: process.env.GITHUB_CLIENT_ID,
    GITHUB_CLIENT_SECRET: process.env.GITHUB_CLIENT_SECRET,
    GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID,
    GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET,
    REQUIRE_EMAIL_VERIFICATION: process.env.REQUIRE_EMAIL_VERIFICATION,
    ALTCHA_HMAC_KEY: process.env.ALTCHA_HMAC_KEY,
    AUTH_RATE_LIMIT_PER_MINUTE: process.env.AUTH_RATE_LIMIT_PER_MINUTE,
    TRUSTED_PROXY_HOPS: process.env.TRUSTED_PROXY_HOPS,
    JOBS_WORKER_ENABLED: process.env.JOBS_WORKER_ENABLED,
    TRASH_RETENTION_DAYS: process.env.TRASH_RETENTION_DAYS,
    STORAGE_DIR: process.env.STORAGE_DIR,
    MAX_UPLOAD_MB: process.env.MAX_UPLOAD_MB,
    STRIPE_SECRET_KEY: process.env.STRIPE_SECRET_KEY,
    STRIPE_WEBHOOK_SECRET: process.env.STRIPE_WEBHOOK_SECRET,
    STRIPE_PRICE_PRO_MONTHLY: process.env.STRIPE_PRICE_PRO_MONTHLY,
    STRIPE_PRICE_PRO_YEARLY: process.env.STRIPE_PRICE_PRO_YEARLY,
    EMBEDDINGS_API_KEY: process.env.EMBEDDINGS_API_KEY,
    EMBEDDINGS_API_URL: process.env.EMBEDDINGS_API_URL,
    EMBEDDINGS_MODEL: process.env.EMBEDDINGS_MODEL,
    NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
    NEXT_PUBLIC_APP_NAME: process.env.NEXT_PUBLIC_APP_NAME,
  },
  skipValidation:
    Boolean(process.env.SKIP_ENV_VALIDATION) ||
    process.env.NODE_ENV === 'test' ||
    process.env.NEXT_PHASE === 'phase-production-build',
  emptyStringAsUndefined: true,
});

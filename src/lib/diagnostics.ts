import { access, constants } from 'node:fs/promises';
import { modules } from '@/config/modules';
import { env } from '@/lib/env';
import { prisma } from '@/lib/prisma';
import { requestId } from '@/lib/request-id';
import { hasStarted } from '@/lib/startup';

const lastFailures = new Map<string, string>();
async function measure(name: string, check: (() => Promise<unknown>) | false) {
  if (!check) return { name, status: 'off', ms: null, error: null };
  const start = performance.now();
  let status = 'ok';
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      check(),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('Timeout')), 4000);
      }),
    ]);
  } catch (error) {
    status = 'error';
    const reason =
      error instanceof Error && /^(HTTP \d+|Timeout)$/.test(error.message)
        ? error.message
        : 'Unavailable';
    lastFailures.set(name, `${new Date().toISOString()} · ${reason}`);
  } finally {
    clearTimeout(timer);
  }
  return { name, status, ms: Math.round(performance.now() - start), error: lastFailures.get(name) };
}

function provider(url: string, key: string | undefined) {
  return (
    !!key &&
    (async () => {
      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${key}`, 'X-Request-Id': await requestId() },
        cache: 'no-store',
        redirect: 'error',
        signal: AbortSignal.timeout(3500),
      });
      await res.body?.cancel();
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
    })
  );
}

export function diagnostics() {
  return Promise.all([
    measure('PostgreSQL', () => prisma.$queryRaw`SELECT 1`),
    measure(
      'pg-boss',
      env.JOBS_WORKER_ENABLED &&
        (async () => {
          if (!hasStarted()) throw new Error('Starting');
          await prisma.$queryRaw`SELECT 1 FROM pgboss.queue LIMIT 1`;
        }),
    ),
    measure(
      'Storage',
      modules.files && (() => access(env.STORAGE_DIR, constants.R_OK | constants.W_OK)),
    ),
    measure(
      'Stripe',
      modules.billing && provider('https://api.stripe.com/v1/balance', env.STRIPE_SECRET_KEY),
    ),
    measure('Resend', provider('https://api.resend.com/domains', env.RESEND_API_KEY)),
    measure('Embeddings', provider(`${env.EMBEDDINGS_API_URL}/models`, env.EMBEDDINGS_API_KEY)),
  ]);
}

import { PgBoss, type Queue, type SendOptions } from 'pg-boss';

import { env } from '@/lib/env';
import { logger } from '@/lib/logger';
import { requestId } from '@/lib/request-id';

export type JobPayloads = {
  'email.send': { to: string; subject: string; html: string; text: string };
  'stripe.sync': { eventId: string };
  'item.embed': { itemId: string };
  'maintenance.cleanup': Record<string, never>;
  'notification.digest': Record<string, never>;
};

export type JobName = keyof JobPayloads;

const RETRY = { retryLimit: 5, retryDelay: 30, retryBackoff: true };

export const QUEUES: Record<JobName, Omit<Queue, 'name'>> = {
  // Emails can carry one-time links, so finished jobs are not kept around.
  'email.send': { ...RETRY, deleteAfterSeconds: 3600 },
  'stripe.sync': { ...RETRY, retryLimit: 10 },
  'item.embed': RETRY,
  'maintenance.cleanup': { retryLimit: 1 },
  'notification.digest': { retryLimit: 1 },
};

const globalForQueue = globalThis as unknown as { pgBoss?: Promise<PgBoss> };

async function startBoss(): Promise<PgBoss> {
  const isWorker = env.JOBS_WORKER_ENABLED;
  const boss = new PgBoss({
    connectionString: env.DATABASE_URL,
    max: 4,
    // Only worker instances run maintenance and cron; the others just enqueue.
    supervise: isWorker,
    schedule: isWorker,
  });
  boss.on('error', (error) => logger.error({ err: error }, 'pg-boss error'));
  await boss.start();
  for (const [name, options] of Object.entries(QUEUES)) {
    await boss.createQueue(name, options);
  }
  return boss;
}

/** pg-boss installs and migrates its own `pgboss` schema, outside of Prisma's migrations. */
export function getBoss(): Promise<PgBoss> {
  if (!globalForQueue.pgBoss) {
    globalForQueue.pgBoss = startBoss().catch((error) => {
      // Let the next call try again instead of caching the failure.
      globalForQueue.pgBoss = undefined;
      throw error;
    });
  }
  return globalForQueue.pgBoss;
}

export async function enqueue<TName extends JobName>(
  name: TName,
  data: JobPayloads[TName],
  options?: SendOptions,
): Promise<string | null> {
  const boss = await getBoss();
  return boss.send(name, { ...data, requestId: await requestId() }, options);
}

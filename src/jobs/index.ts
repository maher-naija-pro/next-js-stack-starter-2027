import { cleanupExpiredData } from '@/jobs/cleanup';
import { syncStripeEvent } from '@/lib/billing';
import { deliverEmail } from '@/lib/email';
import { embedItem } from '@/lib/embeddings';
import { captureError } from '@/lib/error-log';
import { logger } from '@/lib/logger';
import { getBoss, type JobName, type JobPayloads } from '@/lib/queue';

type JobHandlers = {
  [TName in JobName]: (data: JobPayloads[TName], jobId: string) => Promise<void>;
};

const handlers: JobHandlers = {
  'email.send': deliverEmail,
  'stripe.sync': ({ eventId }) => syncStripeEvent(eventId),
  'item.embed': ({ itemId }) => embedItem(itemId),
  'maintenance.cleanup': cleanupExpiredData,
};

async function register<TName extends JobName>(name: TName, handler: JobHandlers[TName]) {
  const boss = await getBoss();
  await boss.work<JobPayloads[TName]>(name, async (jobs) => {
    for (const job of jobs) {
      try {
        await handler(job.data, job.id);
      } catch (error) {
        await captureError(error, { source: 'job', path: name });
        // Rethrow so pg-boss marks the attempt as failed and retries with backoff.
        throw error;
      }
    }
  });
}

/** Called once per server instance from `src/instrumentation.ts`. */
export async function startWorkers() {
  const boss = await getBoss();
  for (const name of Object.keys(handlers) as JobName[]) {
    await register(name, handlers[name]);
  }
  await boss.schedule('maintenance.cleanup', '30 3 * * *', {});

  process.once('SIGTERM', () => {
    void boss.stop({ graceful: true, timeout: 5000 });
  });
  logger.info({ queues: Object.keys(handlers) }, 'Background workers started');
}

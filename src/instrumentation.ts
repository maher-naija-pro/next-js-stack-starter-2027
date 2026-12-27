import type { Instrumentation } from 'next';

export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;

  const { traceRequests } = await import('@/lib/trace-requests');
  traceRequests();

  const { databaseEnabled } = await import('@/config/features');
  const { env } = await import('@/lib/env');
  const { markStarted } = await import('@/lib/startup');
  if (!databaseEnabled() || !env.JOBS_WORKER_ENABLED) {
    markStarted();
    return;
  }

  const { logger } = await import('@/lib/logger');
  const { startWorkers } = await import('@/jobs');
  // Not awaited: the server must still boot (and report itself unhealthy) if Postgres is down.
  const start = (attempt = 1) => {
    startWorkers()
      .then(markStarted)
      .catch((error) => {
        const delay = Math.min(60_000, 2 ** attempt * 1000);
        logger.error({ err: error, retryInMs: delay }, 'Could not start background workers');
        setTimeout(() => start(attempt + 1), delay).unref();
      });
  };
  start();
}

/** The visitor left before the page finished streaming: not an error of the application. */
function isClientDisconnect(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  return (
    error.name === 'AbortError' ||
    error.name === 'ResponseAborted' ||
    error.message.startsWith('The destination stream ')
  );
}

export const onRequestError: Instrumentation.onRequestError = async (error, request, context) => {
  if (process.env.NEXT_RUNTIME !== 'nodejs' || isClientDisconnect(error)) return;
  const { captureError } = await import('@/lib/error-log');
  await captureError(error, { source: context.routeType, path: request.path.split('?')[0] });
};

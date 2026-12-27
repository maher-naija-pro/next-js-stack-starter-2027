import { createHash } from 'node:crypto';

import { databaseEnabled } from '@/config/features';
import { logger } from '@/lib/logger';
import { prisma } from '@/lib/prisma';
import { requestId } from '@/lib/request-id';

export type ErrorContext = {
  /** Where it happened: render, route, action, proxy, job, client. */
  source: string;
  path?: string;
  userId?: string;
};

/** Groups occurrences of the same error: ids and numbers in the message do not matter. */
export function getErrorFingerprint(source: string, name: string, message: string, stack = '') {
  const normalized = message
    .replace(/[0-9a-f]{8}-[0-9a-f-]{27}/gi, '<id>')
    .replace(/\d+/g, '<n>')
    .slice(0, 500);
  const firstFrame = stack.split('\n').find((line) => line.trim().startsWith('at ')) ?? '';
  const frame = firstFrame.trim().replace(/:\d+:\d+/g, '');
  return createHash('sha256').update([source, name, normalized, frame].join('|')).digest('hex');
}

/** Logs an error and records it in Postgres for /admin/errors. Never throws. */
export async function captureError(error: unknown, context: ErrorContext): Promise<void> {
  logger.error({ err: error, ...context, requestId: await requestId() }, 'Captured error');
  if (!databaseEnabled()) return;

  const name = error instanceof Error ? error.name : 'Error';
  const message = (error instanceof Error ? error.message : String(error)).slice(0, 2000);
  const stack = error instanceof Error ? error.stack?.slice(0, 8000) : undefined;
  const fingerprint = getErrorFingerprint(context.source, name, message, stack);
  const occurrence = { message, stack, path: context.path, userId: context.userId };

  try {
    await prisma.errorLog.upsert({
      where: { fingerprint },
      create: { fingerprint, name, source: context.source, ...occurrence },
      // A resolved error that comes back is reopened.
      update: { ...occurrence, count: { increment: 1 }, lastSeenAt: new Date(), resolvedAt: null },
    });
  } catch (dbError) {
    logger.error({ err: dbError }, 'Could not store error log');
  }
}

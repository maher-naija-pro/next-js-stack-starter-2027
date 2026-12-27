import { env } from '@/lib/env';
import { purgeDocuments } from '@/lib/files';
import { logger } from '@/lib/logger';
import { prisma } from '@/lib/prisma';

const DAY_MS = 24 * 60 * 60 * 1000;

/** How long each kind of record is kept, in days. */
export const RETENTION_DAYS = {
  auditLog: 365,
  pageView: 395,
  readNotification: 90,
  resolvedError: 30,
  stripeEvent: 90,
};

export async function cleanupExpiredData() {
  const now = new Date();
  const before = (days: number) => new Date(now.getTime() - days * DAY_MS);

  const [
    sessions,
    verifications,
    challenges,
    auditLogs,
    pageViews,
    notifications,
    errors,
    events,
    trash,
  ] = await prisma.$transaction([
    prisma.session.deleteMany({ where: { expiresAt: { lt: now } } }),
    prisma.verification.deleteMany({ where: { expiresAt: { lt: now } } }),
    prisma.usedChallenge.deleteMany({ where: { expiresAt: { lt: now } } }),
    prisma.auditLog.deleteMany({ where: { createdAt: { lt: before(RETENTION_DAYS.auditLog) } } }),
    prisma.pageView.deleteMany({ where: { createdAt: { lt: before(RETENTION_DAYS.pageView) } } }),
    prisma.notification.deleteMany({
      where: { readAt: { lt: before(RETENTION_DAYS.readNotification) } },
    }),
    prisma.errorLog.deleteMany({
      where: { resolvedAt: { lt: before(RETENTION_DAYS.resolvedError) } },
    }),
    prisma.stripeEvent.deleteMany({
      where: { processedAt: { lt: before(RETENTION_DAYS.stripeEvent) } },
    }),
    prisma.item.deleteMany({
      where: { deletedAt: { lt: before(env.TRASH_RETENTION_DAYS ?? 30) } },
    }),
  ]);

  const files = await purgeDocuments({
    deletedAt: { lt: before(env.TRASH_RETENTION_DAYS ?? 30) },
  });

  logger.info(
    {
      trash: trash.count,
      trashedFiles: files,
      sessions: sessions.count,
      verifications: verifications.count,
      challenges: challenges.count,
      auditLogs: auditLogs.count,
      pageViews: pageViews.count,
      notifications: notifications.count,
      errors: errors.count,
      stripeEvents: events.count,
    },
    'Expired data cleaned up',
  );
}

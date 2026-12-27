import { logger } from '@/lib/logger';
import { prisma } from '@/lib/prisma';
import { publish } from '@/lib/realtime';

/** Values interpolated into the translated text (`notifications.types` in src/i18n/messages). */
export type NotificationData = {
  'organization.invited': { organization: string; inviter: string };
  'organization.joined': { organization: string; member: string };
  'account.role_changed': { role: string };
  'billing.updated': { plan: string };
};

export type NotificationType = keyof NotificationData;

/** Stores an in-app notification and pushes it to the user's open tabs. Never throws. */
export async function notify<TType extends NotificationType>(
  userId: string,
  type: TType,
  data: NotificationData[TType],
  href?: string,
): Promise<void> {
  try {
    await prisma.notification.create({ data: { userId, type, data, href } });
    await publish({ userId, type: 'notification' });
  } catch (error) {
    logger.error({ err: error, userId, type }, 'Could not send notification');
  }
}

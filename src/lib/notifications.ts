import { logger } from '@/lib/logger';
import { deliver, utcDay } from '@/lib/notification-digest';
import { prisma } from '@/lib/prisma';

/** Values interpolated into the translated text (`notifications.types` in src/i18n/messages). */
export type NotificationData = {
  'organization.invited': { organization: string; inviter: string };
  'organization.joined': { organization: string; member: string };
  'account.role_changed': { role: string };
  'billing.updated': { plan: string };
};

export type NotificationType = keyof NotificationData;

/** Opt in to external channels per event; transactional auth mail stays independent. */
export async function notify<TType extends NotificationType>(
  userId: string,
  type: TType,
  data: NotificationData[TType],
  href?: string,
): Promise<void> {
  try {
    const prefs = await prisma.notificationPreference.findUnique({
      where: { userId_type: { userId, type } },
    });
    const event = { type, data, locale: prefs?.locale ?? 'en', ...(href ? { href } : {}) };
    const day = utcDay();
    await Promise.all(
      (['inApp', 'email', 'push'] as const).map(async (channel) => {
        const mode = prefs?.[channel] ?? (channel === 'inApp' ? 'IMMEDIATE' : 'OFF');
        if (mode === 'IMMEDIATE') return deliver(userId, channel, [event]);
        if (mode === 'DAILY') {
          await prisma.notificationDigest.upsert({
            where: { userId_channel_day: { userId, channel, day } },
            create: { userId, channel, day, events: [event] },
            update: { events: { push: event } },
          });
        }
      }),
    );
  } catch (error) {
    logger.error({ err: error, userId, type }, 'Could not send notification');
  }
}

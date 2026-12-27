import { sendNotification } from 'web-push';
import { z } from 'zod';
import { siteConfig } from '@/config/site';
import type { NotificationChannel } from '@/generated/prisma/client';
import { format, getMessages } from '@/i18n';
import { roleLabel } from '@/i18n/role-label';
import type { NotificationType } from '@/lib/notifications';
import { prisma } from '@/lib/prisma';
import { enqueue } from '@/lib/queue';
import { publish } from '@/lib/realtime';

const schema = z.object({
  type: z.string(),
  data: z.record(z.string(), z.string()),
  href: z.string().optional(),
  locale: z.string(),
});
type Event = z.infer<typeof schema>;

export async function deliver(userId: string, channel: NotificationChannel, events: Event[]) {
  if (!events.length) return;
  if (channel === 'inApp') {
    await prisma.notification.createMany({
      data: events.map(({ type, data, href }) => ({ userId, type, data, href })),
    });
    await publish({ userId, type: 'notification' });
    return;
  }
  const subject = `${siteConfig.name} · Notifications (${events.length})`;
  if (channel === 'email') {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { email: true, emailVerified: true },
    });
    if (!user?.emailVerified) return;
    const text = events
      .map(({ type, data, locale }) => {
        const messages = getMessages(locale);
        const values = data.role ? { ...data, role: roleLabel(messages, data.role) } : data;
        return format(messages.notifications[type as NotificationType], values);
      })
      .join('\n');
    const html = `<pre>${text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')}</pre>`;
    await enqueue('email.send', { to: user.email, subject, html, text });
    return;
  }
  const {
    VAPID_PUBLIC_KEY: publicKey,
    VAPID_PRIVATE_KEY: privateKey,
    VAPID_SUBJECT: contact,
  } = process.env;
  if (!publicKey || !privateKey || !contact) return;
  const subscriptions = await prisma.pushSubscription.findMany({ where: { userId } });
  for (const { id, endpoint, auth, p256dh } of subscriptions) {
    try {
      // No personal content on lock screens or on shared devices.
      await sendNotification({ endpoint, keys: { auth, p256dh } }, subject, {
        vapidDetails: { subject: contact, publicKey, privateKey },
        timeout: 5000,
      });
    } catch (error) {
      if (
        error instanceof Error &&
        'statusCode' in error &&
        (error.statusCode === 404 || error.statusCode === 410)
      ) {
        await prisma.pushSubscription.deleteMany({ where: { id } });
      } else throw new Error('Push delivery failed');
    }
  }
}

export function utcDay() {
  const day = new Date();
  day.setUTCHours(0, 0, 0, 0);
  return day;
}

export async function deliverDigests() {
  const eligible = {
    day: { lt: utcDay() },
    OR: [{ claimedAt: null }, { claimedAt: { lt: new Date(Date.now() - 1800000) } }],
  };
  const rows = await prisma.notificationDigest.findMany({
    where: eligible,
    orderBy: { day: 'asc' },
    take: 100,
    select: { id: true },
  });
  for (const { id } of rows) {
    const [row] = await prisma.notificationDigest.updateManyAndReturn({
      where: { id, ...eligible },
      data: { claimedAt: new Date() },
    });
    if (!row) continue;
    const prefs = await prisma.notificationPreference.findMany({ where: { userId: row.userId } });
    const events = z
      .array(schema)
      .parse(row.events)
      .filter((e) => prefs.some((p) => p.type === e.type && p[row.channel] === 'DAILY'));
    await deliver(row.userId, row.channel, events);
    await prisma.notificationDigest.delete({ where: { id } });
  }
}

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { PushButton } from '@/components/settings/push-button';
import { Button } from '@/components/ui/button';
import { modules } from '@/config/modules';
import { getServerMessages } from '@/i18n/server';
import { requireAuth } from '@/lib/auth-server';
import type { NotificationType } from '@/lib/notifications';
import { prisma } from '@/lib/prisma';

const types: NotificationType[] = [
  'organization.invited',
  'organization.joined',
  'account.role_changed',
  'billing.updated',
];
const channels = ['inApp', 'email', 'push'] as const;
const pushEnabled = !!(
  process.env.VAPID_PUBLIC_KEY &&
  process.env.VAPID_PRIVATE_KEY &&
  process.env.VAPID_SUBJECT
);
const visible = types.filter((type) =>
  type.startsWith('organization.')
    ? modules.organization
    : type !== 'billing.updated' || modules.billing,
);

async function save(form: FormData) {
  'use server';
  const {
    user: { id: userId },
  } = await requireAuth();
  const { locale } = await getServerMessages();
  await prisma.$transaction(
    visible.map((type) => {
      const frequency = (channel: string) =>
        z.enum(['OFF', 'IMMEDIATE', 'DAILY']).parse(form.get(`${type}:${channel}`));
      const prefs = {
        locale,
        inApp: frequency('inApp'),
        email: frequency('email'),
        push: pushEnabled ? frequency('push') : ('OFF' as const),
      };
      return prisma.notificationPreference.upsert({
        where: { userId_type: { userId, type } },
        update: prefs,
        create: { userId, type, ...prefs },
      });
    }),
  );
  revalidatePath('/settings');
}

export async function NotificationSettings({ userId }: { userId: string }) {
  const { locale } = await getServerMessages();
  const fr = locale === 'fr';
  const labels = fr
    ? ['Invitation', 'Nouveau membre', 'Changement de rôle', 'Facturation']
    : ['Invitation', 'New member', 'Role change', 'Billing'];
  const prefs = await prisma.notificationPreference.findMany({ where: { userId } });
  return (
    <div className="space-y-4 rounded-lg border p-4">
      <form action={save} className="space-y-4 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr>
              <th>{fr ? 'Événement' : 'Event'}</th>
              <th>App</th>
              <th>Email</th>
              <th>Push</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((type) => {
              const p = prefs.find((row) => row.type === type);
              const label = labels[types.indexOf(type)];
              return (
                <tr key={type}>
                  <th className="py-3">{label}</th>
                  {channels.map((channel) => (
                    <td key={channel}>
                      <select
                        className="rounded border p-2"
                        aria-label={`${label} · ${channel}`}
                        name={`${type}:${channel}`}
                        disabled={channel === 'push' && !pushEnabled}
                        defaultValue={p?.[channel] ?? (channel === 'inApp' ? 'IMMEDIATE' : 'OFF')}
                      >
                        <option value="OFF">{fr ? 'Jamais' : 'Off'}</option>
                        <option value="IMMEDIATE">{fr ? 'Immédiat' : 'Immediate'}</option>
                        <option value="DAILY">{fr ? 'Quotidien' : 'Daily'}</option>
                      </select>
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
        <Button>{fr ? 'Enregistrer' : 'Save'}</Button>
      </form>
      {pushEnabled && <PushButton publicKey={process.env.VAPID_PUBLIC_KEY ?? ''} />}
      <p className="text-sm text-muted-foreground">
        {fr
          ? 'Les e-mails nécessitent une adresse vérifiée. Résumé quotidien à minuit UTC.'
          : 'Email requires a verified address. Daily summaries run at midnight UTC.'}
      </p>
    </div>
  );
}

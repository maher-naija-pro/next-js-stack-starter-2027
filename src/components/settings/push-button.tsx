'use client';
import { useTransition } from 'react';
import { toast } from 'sonner';
import { subscribeAction, unsubscribeAction } from '@/app/(app)/settings/push';
import { Button } from '@/components/ui/button';
import { useI18n } from '@/i18n/client';

export function PushButton({ publicKey }: { publicKey: string }) {
  const [busy, start] = useTransition();
  const fr = useI18n().locale === 'fr';
  function change(enable: boolean) {
    start(async () => {
      try {
        if (enable && (await Notification.requestPermission()) !== 'granted') throw new Error();
        await navigator.serviceWorker.register('/push-sw.js');
        const { pushManager } = await navigator.serviceWorker.ready;
        if (enable) {
          const subscription = await pushManager.subscribe({
            applicationServerKey: publicKey,
            userVisibleOnly: true,
          });
          const { keys } = subscription.toJSON();
          const result = await subscribeAction({
            endpoint: subscription.endpoint,
            keys: { auth: keys?.auth ?? '', p256dh: keys?.p256dh ?? '' },
          });
          if (!result.ok) throw new Error();
        } else {
          const sub = await pushManager.getSubscription();
          if (sub) {
            await sub.unsubscribe();
            await unsubscribeAction({ endpoint: sub.endpoint });
          }
        }
        toast.success(fr ? 'Appareil mis à jour' : 'Device updated');
      } catch {
        toast.error(fr ? 'Push indisponible sur cet appareil' : 'Push unavailable on this device');
      }
    });
  }
  return (
    <div className="flex flex-wrap gap-2">
      <Button variant="outline" disabled={busy} onClick={() => change(true)}>
        {fr ? 'Activer sur cet appareil' : 'Enable on this device'}
      </Button>
      <Button variant="outline" disabled={busy} onClick={() => change(false)}>
        {fr ? 'Désactiver sur cet appareil' : 'Disable on this device'}
      </Button>
    </div>
  );
}

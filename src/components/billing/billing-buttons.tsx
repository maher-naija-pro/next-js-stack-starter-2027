'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useTransition } from 'react';
import { toast } from 'sonner';

import { createCheckoutAction, createPortalAction } from '@/app/(app)/billing/actions';
import { Button } from '@/components/ui/button';
import type { BillingInterval } from '@/config/billing';
import { useI18n } from '@/i18n/client';
import type { ActionResult } from '@/lib/safe-action';

function useStripeRedirect() {
  const [isPending, startTransition] = useTransition();
  const redirect = (action: () => Promise<ActionResult<{ url: string }>>) => {
    startTransition(async () => {
      const result = await action();
      if (!result.ok) toast.error(result.error);
      else window.location.assign(result.data.url);
    });
  };
  return { redirect, isPending };
}

export function SubscribeButton({ interval }: { interval: BillingInterval }) {
  const t = useI18n().messages.billing;
  const { redirect, isPending } = useStripeRedirect();
  return (
    <Button disabled={isPending} onClick={() => redirect(() => createCheckoutAction({ interval }))}>
      {interval === 'month' ? t.subscribeMonthly : t.subscribeYearly}
    </Button>
  );
}

export function ManageButton() {
  const t = useI18n().messages.billing;
  const { redirect, isPending } = useStripeRedirect();
  return (
    <Button
      variant="outline"
      className="w-fit"
      disabled={isPending}
      onClick={() => redirect(() => createPortalAction({}))}
    >
      {t.manage}
    </Button>
  );
}

/** The plan is activated by the webhook, which can arrive a few seconds after the redirect. */
export function CheckoutSuccess() {
  const router = useRouter();
  const t = useI18n().messages.billing;

  useEffect(() => {
    const interval = setInterval(() => router.refresh(), 3000);
    const timeout = setTimeout(() => clearInterval(interval), 60_000);
    return () => {
      clearInterval(interval);
      clearTimeout(timeout);
    };
  }, [router]);

  return (
    <p role="status" className="rounded-lg bg-emerald-500/10 p-4 text-sm">
      {t.success}
    </p>
  );
}

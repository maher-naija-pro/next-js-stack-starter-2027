import type { Metadata } from 'next';

import {
  CheckoutSuccess,
  ManageButton,
  SubscribeButton,
} from '@/components/billing/billing-buttons';
import { PageHeader } from '@/components/page-header';
import { Badge } from '@/components/ui/badge';
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { format, formatDate } from '@/i18n';
import { getServerMessages } from '@/i18n/server';
import { requireAuth } from '@/lib/auth-server';
import { getProPrices, getSubscription, isBillingEnabled } from '@/lib/billing';
import { captureError } from '@/lib/error-log';
import { can } from '@/lib/permissions';
import { getWorkspace } from '@/lib/workspace';

export async function generateMetadata(): Promise<Metadata> {
  const { messages } = await getServerMessages();
  return { title: messages.common.billing };
}

export default async function BillingPage({
  searchParams,
}: {
  searchParams: Promise<{ checkout?: string }>;
}) {
  const session = await requireAuth('/billing');
  const [workspace, { checkout }, { locale, messages }, prices] = await Promise.all([
    getWorkspace(session),
    searchParams,
    getServerMessages(),
    // Stripe being unreachable must not hide the current plan.
    getProPrices().catch(async (error) => {
      await captureError(error, { source: 'render', path: '/billing' });
      return [];
    }),
  ]);
  if (!can(workspace, 'billing:read')) return <p>{messages.errors.forbidden}</p>;
  const subscription = await getSubscription(workspace);
  const canManage = can(workspace, 'billing:manage');
  const t = messages.billing;

  const formatPrice = (amount: number, currency: string) => {
    const formatter = new Intl.NumberFormat(locale, { style: 'currency', currency });
    // Stripe amounts are in the smallest unit of the currency (there is none for JPY, for example).
    return formatter.format(
      amount / 10 ** (formatter.resolvedOptions().maximumFractionDigits ?? 2),
    );
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={messages.common.billing}
        description={format(t.subtitle, {
          workspace:
            workspace.type === 'organization'
              ? workspace.organizationName
              : messages.common.personalWorkspace,
        })}
      />
      {checkout === 'success' && !subscription && <CheckoutSuccess />}
      {!isBillingEnabled() && (
        <p className="rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground">
          {t.disabled}
        </p>
      )}
      {!canManage && <p className="text-sm text-muted-foreground">{t.managersOnly}</p>}

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>{t.free}</CardTitle>
            <CardDescription>{t.freeDescription}</CardDescription>
            {!subscription && (
              <CardAction>
                <Badge>{t.currentPlan}</Badge>
              </CardAction>
            )}
          </CardHeader>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t.pro}</CardTitle>
            <CardDescription>{t.proDescription}</CardDescription>
            {subscription && (
              <CardAction>
                <Badge>{t.currentPlan}</Badge>
              </CardAction>
            )}
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {subscription ? (
              <>
                {subscription.status === 'past_due' && (
                  <p className="text-sm text-destructive">{t.pastDue}</p>
                )}
                {subscription.currentPeriodEnd && (
                  <p className="text-sm text-muted-foreground">
                    {format(subscription.cancelAtPeriodEnd ? t.ends : t.renews, {
                      date: formatDate(subscription.currentPeriodEnd, locale),
                    })}
                  </p>
                )}
                {canManage && <ManageButton />}
              </>
            ) : (
              prices.map((price) => (
                <div key={price.interval} className="flex items-center justify-between gap-3">
                  <p>
                    <span className="font-heading text-xl font-semibold">
                      {formatPrice(price.amount, price.currency)}
                    </span>{' '}
                    <span className="text-muted-foreground">
                      {price.interval === 'month' ? t.perMonth : t.perYear}
                    </span>
                  </p>
                  {canManage && <SubscribeButton interval={price.interval} />}
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

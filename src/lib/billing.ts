import Stripe from 'stripe';

import {
  BILLING_INTERVALS,
  type BillingInterval,
  ENTITLED_STATUSES,
  type PlanId,
  TERMINAL_STATUSES,
} from '@/config/billing';
import { siteConfig } from '@/config/site';
import { AppError } from '@/lib/api-error';
import { env } from '@/lib/env';
import { logger } from '@/lib/logger';
import { notify } from '@/lib/notifications';
import { prisma } from '@/lib/prisma';
import type { Workspace } from '@/lib/workspace';

/** Billing belongs to exactly one user or one organization. */
type BillingOwner = { userId: string } | { organizationId: string };

let stripeClient: Stripe | undefined;

export function isBillingEnabled(): boolean {
  return Boolean(env.STRIPE_SECRET_KEY);
}

export function getStripe(): Stripe {
  if (!env.STRIPE_SECRET_KEY) {
    throw new AppError('Stripe is not configured.', 503, 'BILLING_DISABLED');
  }
  stripeClient ??= new Stripe(env.STRIPE_SECRET_KEY);
  return stripeClient;
}

function getPriceId(interval: BillingInterval): string | undefined {
  return interval === 'month' ? env.STRIPE_PRICE_PRO_MONTHLY : env.STRIPE_PRICE_PRO_YEARLY;
}

function getOwner(workspace: Workspace): BillingOwner {
  return workspace.type === 'organization'
    ? { organizationId: workspace.organizationId }
    : { userId: workspace.userId };
}

export type ProPrice = { interval: BillingInterval; amount: number; currency: string };

let priceCache: { expiresAt: number; prices: ProPrice[] } | undefined;

/** Amounts come from Stripe, so the page never shows a price that differs from the invoice. */
export async function getProPrices(): Promise<ProPrice[]> {
  if (!isBillingEnabled()) return [];
  if (priceCache && priceCache.expiresAt > Date.now()) return priceCache.prices;

  const prices: ProPrice[] = [];
  for (const interval of BILLING_INTERVALS) {
    const priceId = getPriceId(interval);
    if (!priceId) continue;
    const price = await getStripe().prices.retrieve(priceId);
    if (price.unit_amount !== null) {
      prices.push({ interval, amount: price.unit_amount, currency: price.currency });
    }
  }
  priceCache = { expiresAt: Date.now() + 10 * 60 * 1000, prices };
  return prices;
}

export async function getSubscription(workspace: Workspace) {
  return prisma.subscription.findFirst({
    where: { customer: getOwner(workspace), status: { in: ENTITLED_STATUSES } },
    orderBy: { createdAt: 'desc' },
  });
}

/** Use this to gate paid features: `if ((await getPlan(workspace)) !== 'pro') …` */
export async function getPlan(workspace: Workspace): Promise<PlanId> {
  return (await getSubscription(workspace)) ? 'pro' : 'free';
}

async function getOrCreateCustomerId(workspace: Workspace, email: string): Promise<string> {
  const owner = getOwner(workspace);
  const existing = await prisma.billingCustomer.findFirst({ where: owner });
  if (existing) return existing.stripeCustomerId;

  const customer = await getStripe().customers.create(
    {
      email,
      name: workspace.type === 'organization' ? workspace.organizationName : undefined,
      metadata: owner,
    },
    // Two simultaneous clicks must not create two customers.
    { idempotencyKey: `customer:${Object.values(owner)[0]}` },
  );
  await prisma.billingCustomer.createMany({
    data: { ...owner, stripeCustomerId: customer.id },
    skipDuplicates: true,
  });
  return customer.id;
}

export async function createCheckoutUrl(
  workspace: Workspace,
  email: string,
  interval: BillingInterval,
): Promise<string> {
  const stripe = getStripe();
  const price = getPriceId(interval);
  if (!price) throw new AppError('This plan is not configured.', 503, 'BILLING_DISABLED');
  if (await getSubscription(workspace)) {
    throw new AppError('This workspace already has a subscription.', 409, 'ALREADY_SUBSCRIBED');
  }

  const session = await stripe.checkout.sessions.create({
    mode: 'subscription',
    customer: await getOrCreateCustomerId(workspace, email),
    line_items: [{ price, quantity: 1 }],
    allow_promotion_codes: true,
    success_url: `${siteConfig.url}/billing?checkout=success`,
    cancel_url: `${siteConfig.url}/billing`,
  });
  if (!session.url) throw new Error('Stripe did not return a Checkout URL');
  return session.url;
}

/** Stripe-hosted page to change plan, update the card, download invoices or cancel. */
export async function createPortalUrl(workspace: Workspace): Promise<string> {
  const customer = await prisma.billingCustomer.findFirst({ where: getOwner(workspace) });
  if (!customer) throw new AppError('This workspace has no subscription.', 404, 'NOT_FOUND');
  const session = await getStripe().billingPortal.sessions.create({
    customer: customer.stripeCustomerId,
    return_url: `${siteConfig.url}/billing`,
  });
  return session.url;
}

/** Returns the subscription an event is about, or null for events we do not handle. */
export function getEventSubscriptionId(event: Stripe.Event): string | null {
  switch (event.type) {
    case 'checkout.session.completed': {
      const { subscription } = event.data.object;
      return typeof subscription === 'string' ? subscription : (subscription?.id ?? null);
    }
    case 'customer.subscription.created':
    case 'customer.subscription.updated':
    case 'customer.subscription.deleted':
    case 'customer.subscription.paused':
    case 'customer.subscription.resumed':
      return event.data.object.id;
    default:
      return null;
  }
}

/**
 * `stripe.sync` job handler. Events can arrive late or out of order, so the event only says
 * *which* subscription changed: its state is always read back from Stripe.
 */
export async function syncStripeEvent(eventId: string): Promise<void> {
  const event = await prisma.stripeEvent.findUnique({ where: { id: eventId } });
  if (!event || event.processedAt) return;
  await syncSubscription(event.subscriptionId);
  await prisma.stripeEvent.update({ where: { id: eventId }, data: { processedAt: new Date() } });
}

async function syncSubscription(subscriptionId: string): Promise<void> {
  const subscription = await getStripe().subscriptions.retrieve(subscriptionId);
  const stripeCustomerId =
    typeof subscription.customer === 'string' ? subscription.customer : subscription.customer.id;
  const customer = await prisma.billingCustomer.findUnique({ where: { stripeCustomerId } });
  if (!customer) {
    // Deleted account, or a subscription created outside of this app.
    logger.warn({ subscriptionId }, 'Ignoring a Stripe subscription without a known customer');
    return;
  }

  const item = subscription.items.data[0];
  const state = {
    status: subscription.status,
    priceId: item?.price.id ?? '',
    currentPeriodEnd: item ? new Date(item.current_period_end * 1000) : null,
    cancelAtPeriodEnd: subscription.cancel_at_period_end || subscription.cancel_at !== null,
  };
  const previous = await prisma.subscription.findUnique({ where: { id: subscriptionId } });
  await prisma.subscription.upsert({
    where: { id: subscriptionId },
    create: { id: subscriptionId, customerId: customer.id, ...state },
    update: state,
  });

  const wasEntitled = previous !== null && ENTITLED_STATUSES.includes(previous.status);
  const isEntitled = ENTITLED_STATUSES.includes(state.status);
  if (wasEntitled !== isEntitled) {
    await notifyPlanChange(customer, isEntitled ? 'Pro' : 'Free');
  }
}

async function notifyPlanChange(
  customer: { userId: string | null; organizationId: string | null },
  plan: string,
) {
  const userIds = customer.userId
    ? [customer.userId]
    : (
        await prisma.member.findMany({
          where: {
            organizationId: customer.organizationId ?? undefined,
            role: { in: ['owner', 'admin'] },
          },
          select: { userId: true },
        })
      ).map((member) => member.userId);
  for (const userId of userIds) {
    await notify(userId, 'billing.updated', { plan }, '/billing');
  }
}

/**
 * Must run before a user or organization is deleted. Throws if Stripe refuses, which blocks
 * the deletion: otherwise a deleted account would keep being charged.
 */
export async function cancelSubscriptions(owner: BillingOwner): Promise<void> {
  const subscriptions = await prisma.subscription.findMany({
    where: { customer: owner, status: { notIn: TERMINAL_STATUSES } },
  });
  for (const { id } of subscriptions) {
    await getStripe().subscriptions.cancel(id);
  }
}

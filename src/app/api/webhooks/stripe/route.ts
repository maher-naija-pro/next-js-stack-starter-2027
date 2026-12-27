import type Stripe from 'stripe';

import { apiError, apiOk, handleApiError } from '@/lib/api-error';
import { getEventSubscriptionId, getStripe } from '@/lib/billing';
import { env } from '@/lib/env';
import { prisma } from '@/lib/prisma';
import { enqueue } from '@/lib/queue';

/**
 * Only verifies and records the event: the work is done by the `stripe.sync` job, with retries.
 * Any failure here answers 500, and Stripe sends the event again.
 */
export async function POST(request: Request) {
  if (!env.STRIPE_WEBHOOK_SECRET) return apiError('Billing is not configured', 503);

  const body = await request.text();
  let event: Stripe.Event;
  try {
    event = getStripe().webhooks.constructEvent(
      body,
      request.headers.get('stripe-signature') ?? '',
      env.STRIPE_WEBHOOK_SECRET,
    );
  } catch {
    return apiError('Invalid signature', 400);
  }

  try {
    const subscriptionId = getEventSubscriptionId(event);
    if (subscriptionId) {
      await prisma.stripeEvent.createMany({
        data: { id: event.id, type: event.type, subscriptionId },
        skipDuplicates: true,
      });
      await enqueue('stripe.sync', { eventId: event.id });
    }
    return apiOk({ received: true });
  } catch (error) {
    return handleApiError(error, { path: '/api/webhooks/stripe' });
  }
}

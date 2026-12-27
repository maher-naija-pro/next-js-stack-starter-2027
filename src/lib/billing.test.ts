import { HttpResponse, http } from 'msw';
import Stripe from 'stripe';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({
  stripeEvent: { findUnique: vi.fn(), update: vi.fn(), createMany: vi.fn() },
  billingCustomer: { findUnique: vi.fn(), findFirst: vi.fn(), createMany: vi.fn() },
  subscription: { findUnique: vi.fn(), findFirst: vi.fn(), findMany: vi.fn(), upsert: vi.fn() },
}));
const enqueue = vi.hoisted(() => vi.fn());
const notify = vi.hoisted(() => vi.fn());

vi.mock('@/lib/prisma', () => ({ prisma: db }));
vi.mock('@/lib/queue', () => ({ enqueue }));
vi.mock('@/lib/notifications', () => ({ notify }));
vi.mock('@/lib/env', () => ({
  env: {
    STRIPE_SECRET_KEY: 'test-key',
    STRIPE_WEBHOOK_SECRET: 'test-webhook-secret',
    STRIPE_PRICE_PRO_MONTHLY: 'price_month',
  },
}));

import { POST } from '@/app/api/webhooks/stripe/route';
import { cancelSubscriptions, createCheckoutUrl, syncStripeEvent } from '@/lib/billing';
import type { Workspace } from '@/lib/workspace';
import { server } from '@/mocks/server';

const personal: Workspace = { type: 'personal', userId: 'user-1' };

function mockSubscription(overrides: Record<string, unknown> = {}) {
  server.use(
    http.get('https://api.stripe.com/v1/subscriptions/sub_1', () =>
      HttpResponse.json({
        id: 'sub_1',
        customer: 'cus_1',
        status: 'active',
        cancel_at: null,
        cancel_at_period_end: false,
        items: { data: [{ current_period_end: 1_800_000_000, price: { id: 'price_month' } }] },
        ...overrides,
      }),
    ),
  );
}

describe('billing', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    db.stripeEvent.findUnique.mockResolvedValue({ subscriptionId: 'sub_1', processedAt: null });
    db.billingCustomer.findUnique.mockResolvedValue({ id: 'customer-1', userId: 'user-1' });
    db.subscription.findUnique.mockResolvedValue(null);
  });

  it('stores the state read from Stripe and tells the user', async () => {
    mockSubscription();
    await syncStripeEvent('evt_1');

    expect(db.subscription.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        create: {
          id: 'sub_1',
          customerId: 'customer-1',
          status: 'active',
          priceId: 'price_month',
          currentPeriodEnd: new Date(1_800_000_000_000),
          cancelAtPeriodEnd: false,
        },
      }),
    );
    expect(notify).toHaveBeenCalledWith('user-1', 'billing.updated', { plan: 'Pro' }, '/billing');
    expect(db.stripeEvent.update).toHaveBeenCalled();
  });

  it('does not process the same event twice', async () => {
    db.stripeEvent.findUnique.mockResolvedValue({ processedAt: new Date() });
    await syncStripeEvent('evt_1');
    expect(db.subscription.upsert).not.toHaveBeenCalled();
  });

  it('ignores customers it does not know', async () => {
    mockSubscription();
    db.billingCustomer.findUnique.mockResolvedValue(null);
    await syncStripeEvent('evt_1');
    expect(db.subscription.upsert).not.toHaveBeenCalled();
  });

  it('leaves the event unprocessed when Stripe fails, so that the job retries', async () => {
    server.use(
      http.get('https://api.stripe.com/v1/subscriptions/sub_1', () =>
        HttpResponse.json({ error: { type: 'invalid_request_error' } }, { status: 400 }),
      ),
    );
    await expect(syncStripeEvent('evt_1')).rejects.toThrow();
    expect(db.stripeEvent.update).not.toHaveBeenCalled();
  });

  it('creates a Checkout session for a new customer', async () => {
    db.subscription.findFirst.mockResolvedValue(null);
    db.billingCustomer.findFirst.mockResolvedValue(null);
    let checkout = '';
    server.use(
      http.post('https://api.stripe.com/v1/customers', () => HttpResponse.json({ id: 'cus_1' })),
      http.post('https://api.stripe.com/v1/checkout/sessions', async ({ request }) => {
        checkout = await request.text();
        return HttpResponse.json({ id: 'cs_1', url: 'https://checkout.stripe.com/c/1' });
      }),
    );

    const url = await createCheckoutUrl(personal, 'ada@example.com', 'month');
    expect(url).toBe('https://checkout.stripe.com/c/1');
    expect(new URLSearchParams(checkout).get('customer')).toBe('cus_1');
    expect(new URLSearchParams(checkout).get('line_items[0][price]')).toBe('price_month');
  });

  it('refuses a second subscription for the same workspace', async () => {
    db.subscription.findFirst.mockResolvedValue({ id: 'sub_1' });
    await expect(createCheckoutUrl(personal, 'ada@example.com', 'month')).rejects.toMatchObject({
      code: 'ALREADY_SUBSCRIBED',
    });
  });

  it('blocks the account deletion when the subscription cannot be canceled', async () => {
    db.subscription.findMany.mockResolvedValue([{ id: 'sub_1' }]);
    server.use(
      http.delete('https://api.stripe.com/v1/subscriptions/sub_1', () =>
        HttpResponse.json({ error: { type: 'invalid_request_error' } }, { status: 400 }),
      ),
    );
    await expect(cancelSubscriptions({ userId: 'user-1' })).rejects.toThrow();
  });
});

describe('POST /api/webhooks/stripe', () => {
  const stripe = new Stripe('test-key');
  const send = (event: object, secret = 'test-webhook-secret') => {
    const payload = JSON.stringify(event);
    return POST(
      new Request('http://localhost/api/webhooks/stripe', {
        method: 'POST',
        body: payload,
        headers: {
          'stripe-signature': stripe.webhooks.generateTestHeaderString({ payload, secret }),
        },
      }),
    );
  };
  const event = {
    id: 'evt_1',
    object: 'event',
    type: 'customer.subscription.updated',
    data: { object: { id: 'sub_1' } },
  };

  beforeEach(() => vi.clearAllMocks());

  it('records a signed event and queues its processing', async () => {
    expect((await send(event)).status).toBe(200);
    expect(db.stripeEvent.createMany).toHaveBeenCalledWith({
      data: { id: 'evt_1', type: event.type, subscriptionId: 'sub_1' },
      skipDuplicates: true,
    });
    expect(enqueue).toHaveBeenCalledWith('stripe.sync', { eventId: 'evt_1' });
  });

  it('rejects a forged signature', async () => {
    expect((await send(event, 'another-secret')).status).toBe(400);
    expect(enqueue).not.toHaveBeenCalled();
  });

  it('answers 500 when the event could not be queued, so that Stripe sends it again', async () => {
    enqueue.mockRejectedValueOnce(new Error('database down'));
    expect((await send(event)).status).toBe(500);
  });

  it('accepts and ignores other events', async () => {
    expect((await send({ ...event, type: 'invoice.created' })).status).toBe(200);
    expect(enqueue).not.toHaveBeenCalled();
  });
});

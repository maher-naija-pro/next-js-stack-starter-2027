export const BILLING_INTERVALS = ['month', 'year'] as const;
export type BillingInterval = (typeof BILLING_INTERVALS)[number];

export type PlanId = 'free' | 'pro';

/** Subscription statuses that give access to the paid plan. `past_due` keeps it while Stripe retries. */
export const ENTITLED_STATUSES = ['active', 'trialing', 'past_due'];

/** Statuses after which a subscription can never become active again. */
export const TERMINAL_STATUSES = ['canceled', 'incomplete_expired'];

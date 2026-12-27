import { expect, test } from '@playwright/test';

test('documentation renders and can be searched', async ({ page, request }) => {
  await page.goto('/docs/features/organizations');
  await expect(page.getByRole('heading', { level: 1, name: 'Organizations' })).toBeVisible();
  const results = await (await request.get('/api/docs-search?query=pgBackRest')).json();
  expect(results.length).toBeGreaterThan(0);
});

test('API reference loads within its content security policy', async ({ page }) => {
  await page.goto('/api-docs');
  await expect(page.getByRole('heading', { name: 'List items' }).first()).toBeVisible({
    timeout: 20_000,
  });
});

test('billing explains what is missing when Stripe is not configured', async ({ request }) => {
  test.skip(Boolean(process.env.STRIPE_WEBHOOK_SECRET), 'Stripe is configured');
  expect((await request.post('/api/webhooks/stripe', { data: '{}' })).status()).toBe(503);
});

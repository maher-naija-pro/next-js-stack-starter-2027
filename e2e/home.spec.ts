import { expect, test } from '@playwright/test';

test('home page loads and the counter works', async ({ page }) => {
  await page.goto('/');

  await expect(page.getByRole('heading', { level: 1, name: /stack that ships/i })).toBeVisible();

  await expect(page.getByTestId('count')).toHaveText('0');
  await page.getByLabel('Increment').click();
  await expect(page.getByTestId('count')).toHaveText('1');
});

test('nuqs tab filter updates the URL', async ({ page }) => {
  await page.goto('/');

  await page.getByRole('button', { name: 'settings' }).click();
  await expect(page).toHaveURL(/tab=settings/);
});

test('xstate onboarding wizard advances steps', async ({ page }) => {
  await page.goto('/');

  await expect(page.getByTestId('wizard-status')).toHaveText(/configure/i);
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(page.getByTestId('wizard-status')).toHaveText(/authenticate/i);
});

test('unauthenticated access to /dashboard redirects to /login', async ({ page }) => {
  await page.goto('/dashboard');

  await expect(page).toHaveURL(/\/login\?callbackUrl=%2Fdashboard/);
  await expect(page.getByRole('button', { name: 'Sign in', exact: true })).toBeVisible();
});

test('register page renders and unknown routes show custom 404', async ({ page }) => {
  await page.goto('/register');
  await expect(page.getByRole('button', { name: /create account/i })).toBeVisible();

  await page.goto('/this-route-does-not-exist');
  await expect(page.getByText('404')).toBeVisible();
});

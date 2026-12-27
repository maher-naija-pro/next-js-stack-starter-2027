import { expect, test } from '@playwright/test';

import { ADMIN, query, register, signIn } from './helpers';

// Flags apply to the whole instance: these tests must not run at the same time.
test.describe.configure({ mode: 'serial' });

test('admin pages are closed to regular users', async ({ page }) => {
  await register(page, 'regular');
  for (const path of ['', '/analytics', '/audit', '/errors', '/flags']) {
    await page.goto(`/admin${path}`);
    await expect(page).toHaveURL(/\/dashboard/);
  }
});

test('admin manages a user: role, impersonation, suspension', async ({ page, browser }) => {
  const targetPage = await browser.newPage();
  const target = await register(targetPage, 'target');

  await signIn(page, ADMIN);
  await expect(page).toHaveURL(/\/dashboard/);
  await page.goto(`/admin?q=${target.email}`);
  const openMenu = () => page.getByRole('button', { name: `Actions for ${target.name}` }).click();

  await openMenu();
  await page.getByRole('menuitem', { name: 'Make admin' }).click();
  await expect(page.getByRole('row', { name: target.email }).getByText('Admin')).toBeVisible();
  await expect(targetPage.getByTestId('unread-count')).toHaveText('1');
  await openMenu();
  await page.getByRole('menuitem', { name: 'Remove admin role' }).click();
  await expect(page.getByRole('row', { name: target.email }).getByText('User')).toBeVisible();

  await openMenu();
  await page.getByRole('menuitem', { name: 'Impersonate' }).click();
  await expect(
    page.getByRole('status').filter({ hasText: `You are signed in as ${target.name}.` }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Return to my account' }).click();
  await expect(page).toHaveURL(/\/admin/);

  await page.goto(`/admin?q=${target.email}`);
  await openMenu();
  await page.getByRole('menuitem', { name: 'Suspend' }).click();
  await page.getByLabel('Reason (optional)').fill('Spam');
  await page.getByRole('dialog').getByRole('button', { name: 'Suspend' }).click();
  await expect(page.getByText('Account suspended')).toBeVisible();
  await targetPage.goto('/dashboard');
  await expect(targetPage).toHaveURL(/\/login/);
  await signIn(targetPage, target);
  await expect(
    targetPage.getByRole('alert').getByText('This account has been suspended.'),
  ).toBeVisible();
  await targetPage.close();

  const actions = await query<{ action: string; ipAddress: string | null }>(
    `SELECT action, "ipAddress" FROM audit_log WHERE "targetId" =
       (SELECT id FROM "user" WHERE email = $1) ORDER BY "createdAt"`,
    [target.email],
  );
  expect(actions.map((entry) => entry.action)).toEqual([
    'admin.role_changed',
    'admin.role_changed',
    'admin.impersonation_started',
    'admin.user_banned',
  ]);
  expect(actions.every((entry) => entry.ipAddress)).toBe(true);
  await page.goto('/admin/audit?filter=admin');
  await expect(page.getByText('admin.user_banned').first()).toBeVisible();
});

test('admin sees and resolves browser errors', async ({ page, request }) => {
  const message = `E2E failure ${crypto.randomUUID()} in checkout`;
  for (let i = 0; i < 2; i += 1) {
    await request.post('/api/errors', { data: { name: 'TypeError', message, path: '/checkout' } });
  }
  await signIn(page, ADMIN);
  await expect(page).toHaveURL(/\/dashboard/);
  await page.goto('/admin/errors?q=in%20checkout&filter=open');
  const row = page.getByRole('row').filter({ hasText: 'E2E failure' });
  await expect(row).toHaveCount(1);
  await row.getByRole('button', { name: 'Mark as resolved' }).click();
  await expect(row).toHaveCount(0);
});

test('admin turns a feature off with a flag', async ({ page }) => {
  await signIn(page, ADMIN);
  await expect(page).toHaveURL(/\/dashboard/);
  const chart = page.getByRole('img', { name: /Items created over/ });
  await expect(chart).toBeVisible();

  const setChartsFlag = async (enabled: boolean) => {
    await page.goto('/admin/flags');
    const flag = page.getByRole('listitem').filter({ hasText: 'dashboard-charts' });
    await flag.getByLabel('Enabled').setChecked(enabled);
    await flag.getByRole('button', { name: 'Save changes' }).click();
    await expect(page.getByText('Flag saved')).toBeVisible();
    await page.goto('/dashboard');
  };
  await setChartsFlag(false);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(chart).toBeHidden();
  await setChartsFlag(true);
  await expect(chart).toBeVisible();
});

test('page views require consent', async ({ browser }) => {
  // Headless browsers identify themselves as such and are ignored as bots.
  const context = await browser.newContext({
    userAgent: 'Mozilla/5.0 (E2E) Firefox/150.0',
    // Own address, so that the views of the other tests do not use up its rate limit.
    extraHTTPHeaders: { 'x-forwarded-for': '198.51.100.7' },
  });
  const page = await context.newPage();
  const path = `/blog/one-database`;
  const count = async () =>
    (
      await query<{ n: number }>('SELECT count(*)::int AS n FROM page_view WHERE path = $1', [path])
    )[0]?.n ?? 0;
  const before = await count();
  await page.goto(path);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Accept all' })).toBeVisible();
  expect(await count()).toBe(before);
  await page.getByRole('button', { name: 'Accept all' }).click();
  await expect.poll(count).toBeGreaterThan(before);
  expect((await context.cookies()).map((c) => c.name)).toContain('app-consent');
  await context.close();
});

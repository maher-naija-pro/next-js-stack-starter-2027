import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';

import { modules } from '../src/config/modules';
import { ADMIN, DEMO, signIn } from './helpers';

const page = (path: string, enabled = true) => ({ path, enabled });

const publicPages = [
  page('/'),
  page('/login'),
  page('/register'),
  page('/forgot-password'),
  page('/legal'),
  page('/terms'),
  page('/privacy'),
  page('/cookies'),
  page('/blog', modules.blog),
  page('/docs', modules.docs),
];
const userPages = [
  page('/dashboard'),
  page('/history'),
  page('/history?trash=1'),
  page('/settings'),
  page('/files', modules.files),
  page('/organization', modules.organization),
  page('/billing', modules.billing),
  page('/support', modules.support),
];
const adminPages = [
  page('/admin'),
  page('/admin/audit'),
  page('/admin/errors'),
  page('/admin/flags'),
  page('/admin/operations'),
  page('/admin/analytics', modules.analytics),
  page('/admin/support', modules.support),
];

async function check(page: Page, path: string) {
  await page.goto(path);
  await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
  await page.evaluate(() => document.fonts.ready.then(() => true));
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  // Soft: one run reports the problems of every page.
  expect
    .soft(
      violations.map((v) => ({ rule: v.id, nodes: v.nodes.map((n) => n.target.join(' ')) })),
      path,
    )
    .toEqual([]);
  await page.keyboard.press('Tab');
  await expect(page.locator(':focus')).toHaveCount(1);
}

for (const { path, enabled } of publicPages) {
  if (!enabled) continue;
  test(`accessibility: ${path}`, async ({ page }) => check(page, path));
}

test('accessibility: signed-in pages', async ({ page }) => {
  test.slow();
  await signIn(page, DEMO);
  await expect(page).toHaveURL(/\/dashboard/);
  for (const { path, enabled } of userPages) if (enabled) await check(page, path);
});

test('accessibility: administration', async ({ page }) => {
  test.slow();
  await signIn(page, ADMIN);
  await expect(page).toHaveURL(/\/dashboard/);
  for (const { path, enabled } of adminPages) if (enabled) await check(page, path);
});

test('accessibility: dark theme and command palette', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await signIn(page, DEMO);
  await expect(page).toHaveURL(/\/dashboard/);
  await check(page, '/dashboard');
  await page.getByRole('button', { name: 'Search', exact: true }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  const { violations } = await new AxeBuilder({ page }).include('[role=dialog]').analyze();
  expect(violations.map((v) => v.id)).toEqual([]);
});

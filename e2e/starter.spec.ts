import { expect, test } from '@playwright/test';
import { modules } from '../src/config/modules';
import { query, register } from './helpers';

test('health probes report startup and different request ids; social cards render PNG', async ({
  request,
}) => {
  const ids = new Set<string>();
  for (const name of ['live', 'ready', 'startup']) {
    const response = await request.get(`/api/health/${name}`);
    expect(response.status()).toBe(200);
    expect(response.headers()['x-request-id']).toBeTruthy();
    ids.add(response.headers()['x-request-id']);
  }
  expect(ids.size).toBe(3);
  const card = await request.get('/api/og?path=/terms&locale=fr');
  expect(card.headers()['content-type']).toContain('image/png');
  expect((await card.body()).subarray(1, 4).toString()).toBe('PNG');
});

test('support ticket with private attachment and reply', async ({ page }) => {
  test.skip(!modules.support, 'Support disabled');
  await register(page, 'support');
  await page.goto('/support');
  await page.getByRole('group').getByText('New ticket', { exact: true }).click();
  await page.getByRole('textbox', { name: 'Subject', exact: true }).fill('Help with export');
  await page
    .getByRole('textbox', { name: 'Message', exact: true })
    .fill('Cannot export my document');
  await page
    .getByRole('group')
    .getByLabel('Attachments (optional)')
    .setInputFiles({ name: 'details.txt', mimeType: 'text/plain', buffer: Buffer.from('Hello') });
  await page.getByRole('button', { name: 'Submit ticket' }).click();
  await expect(page.getByRole('heading', { name: 'Help with export' })).toBeVisible();
  const href = await page.getByRole('link', { name: 'details.txt' }).getAttribute('href');
  expect(await (await page.request.get(String(href))).text()).toBe('Hello');
  await page.getByLabel('Message', { exact: true }).fill('Second message');
  await page.getByRole('button', { name: 'Send reply' }).click();
  await expect(page.getByText('Second message')).toBeVisible();
});

test('daily notification settings persist and item history can be restored', async ({ page }) => {
  const user = await register(page, 'preferences');
  await page.goto('/settings');
  await page.getByRole('tab', { name: 'Notifications' }).click();
  await page.getByLabel('Role change · email').selectOption('DAILY');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect
    .poll(
      async () =>
        (
          await query<{ email: string }>(
            `SELECT p.email FROM notification_preference p JOIN "user" u ON u.id=p."userId" WHERE u.email=$1 AND p.type='account.role_changed'`,
            [user.email],
          )
        )[0]?.email,
    )
    .toBe('DAILY');
  const [item] = await query<{ id: string }>(
    `INSERT INTO item ("userId",title,"updatedAt") SELECT id,'First title',now() FROM "user" WHERE email=$1 RETURNING id`,
    [user.email],
  );
  await query(`UPDATE item SET title='Edited title' WHERE id=$1`, [item.id]);
  await page.goto('/history');
  await expect(page.getByRole('deletion')).toHaveText('First title');
  await page.getByRole('button', { name: 'Restore' }).click();
  await expect
    .poll(
      async () =>
        (await query<{ title: string }>('SELECT title FROM item WHERE id=$1', [item.id]))[0]?.title,
    )
    .toBe('First title');
  await query(`UPDATE item SET "deletedAt"=now() WHERE id=$1`, [item.id]);
  await page.goto('/history?trash=1');
  await page.getByRole('button', { name: 'Restore' }).click();
  await expect(page.getByText('No results')).toBeVisible();
  await page.goto('/dashboard');
  await expect(page.getByRole('row', { name: /First title/ })).toBeVisible();
});

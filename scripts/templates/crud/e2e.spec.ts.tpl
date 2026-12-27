import { expect, test } from '@playwright/test';

import { register } from './helpers';

test('__slug__: create, edit, search and delete', async ({ page, browser }) => {
  await register(page, '__table__');
  await page.goto('/__slug__');
  const form = page.getByRole('form', { name: 'Create' });
__fillCreate__
  await form.getByRole('button', { name: 'Create' }).click();
  await expect(page.getByRole('cell', { name: '__created__', exact: true })).toBeVisible();

  // Rows belong to the user who created them.
  const [row] = (await (await page.request.get('/api/__slug__')).json()).rows;
  const stranger = await browser.newPage();
  await register(stranger, 'stranger');
  expect((await stranger.request.get(`/api/__slug__/${row.id}`)).status()).toBe(404);
  await stranger.close();

  await page.getByRole('row').getByText('Edit', { exact: true }).last().click();
  const editor = page.getByRole('form', { name: 'Edit' });
  await editor.getByLabel('__mainLabel__', { exact: true }).fill('__updated__');
  await editor.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('cell', { name: '__updated__', exact: true })).toBeVisible();

  await page.goto('/__slug__?q=missing');
  await expect(page.getByRole('cell', { name: '__updated__', exact: true })).toHaveCount(0);
  await page.goto('/__slug__');
  await page.getByRole('row').getByText('Edit', { exact: true }).last().click();
  await editor.getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByRole('cell', { name: '__updated__', exact: true })).toHaveCount(0);
});

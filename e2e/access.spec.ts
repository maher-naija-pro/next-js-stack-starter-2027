import { expect, test } from '@playwright/test';
import sharp from 'sharp';

import { modules } from '../src/config/modules';
import { ADMIN, query, register, signIn, upload } from './helpers';

test('custom roles restrict a member, on pages and on the API', async ({ page, browser }) => {
  test.skip(!modules.organization || !modules.files, 'Organizations or files disabled');
  await register(page, 'role-owner');
  await page.goto('/organization');
  const name = `Roles ${Date.now()}`;
  await page.getByLabel('Organization name').fill(name);
  await page.getByRole('button', { name: 'Create organization' }).click();
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();

  // The invitation flow has its own test: join directly.
  const memberPage = await browser.newPage();
  const member = await register(memberPage, 'role-member');
  await query(
    `INSERT INTO member (id, "organizationId", "userId", role, "createdAt")
     SELECT gen_random_uuid()::text, o.id, u.id, 'member', now()
     FROM organization o, "user" u WHERE o.name = $1 AND u.email = $2`,
    [name, member.email],
  );
  await query(
    `UPDATE session SET "activeOrganizationId" = (SELECT id FROM organization WHERE name = $1)
     WHERE "userId" = (SELECT id FROM "user" WHERE email = $2)`,
    [name, member.email],
  );
  await memberPage.goto('/dashboard');
  await expect(memberPage.getByRole('button', { name: 'New item' })).toBeVisible();

  await page.reload();
  await page.getByText('Add role', { exact: true }).click();
  await page.getByRole('textbox', { name: 'Role name' }).fill('Reader');
  await page.getByRole('checkbox', { name: 'items:read' }).check();
  await page.getByRole('button', { name: 'Save', exact: true }).first().click();
  const assignment = page.getByRole('combobox', { name: member.name, exact: false }).last();
  await expect(assignment.getByRole('option', { name: 'Reader' })).toBeAttached();
  await assignment.selectOption({ label: 'Reader' });
  await page.getByRole('button', { name: 'Save', exact: true }).last().click();
  await expect
    .poll(
      async () =>
        (
          await query<{ name: string }>(
            `SELECT r.name FROM member m JOIN access_role r ON r.id = m."accessRoleId"
             JOIN "user" u ON u.id = m."userId" WHERE u.email = $1`,
            [member.email],
          )
        )[0]?.name,
    )
    .toBe('Reader');

  await memberPage.goto('/dashboard');
  await expect(memberPage.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(memberPage.getByRole('button', { name: 'New item' })).toHaveCount(0);
  expect((await memberPage.request.get('/api/items/export')).status()).toBe(403);
  const file = { name: 'a.txt', mimeType: 'text/plain', buffer: Buffer.from('a') };
  const refused = await memberPage.request.post('/api/files', { multipart: { file } });
  expect(refused.status()).toBe(403);
  await memberPage.goto('/files');
  await expect(memberPage.getByRole('button', { name: 'Upload a file' })).toHaveCount(0);
  if (modules.billing) {
    await memberPage.goto('/billing');
    await expect(memberPage.getByRole('heading', { level: 1 })).toHaveCount(0);
  }
  await memberPage.close();
});

test('support agents answer tickets without other administration rights', async ({
  page,
  browser,
}) => {
  test.skip(!modules.support, 'Support disabled');
  const agentPage = await browser.newPage();
  const agent = await register(agentPage, 'agent');
  await agentPage.goto('/admin/support');
  await expect(agentPage).toHaveURL(/\/dashboard/);

  await signIn(page, ADMIN);
  await expect(page).toHaveURL(/\/dashboard/);
  await page.goto(`/admin?q=${agent.email}`);
  await page.getByRole('button', { name: `Actions for ${agent.name}` }).click();
  await page.getByRole('menuitem', { name: 'Make support agent' }).click();
  await expect(
    page.getByRole('row', { name: agent.email }).getByText('Support agent'),
  ).toBeVisible();

  const customerPage = await browser.newPage();
  const customer = await register(customerPage, 'customer');
  const [ticket] = await query<{ id: string }>(
    `WITH t AS (
       INSERT INTO support_ticket ("userId", subject, "updatedAt")
       SELECT id, 'Agent test', now() FROM "user" WHERE email = $1 RETURNING id
     ), m AS (
       INSERT INTO support_message ("ticketId", "fromSupport", body)
       SELECT id, false, 'Please help' FROM t
     ) SELECT id FROM t`,
    [customer.email],
  );

  await agentPage.goto('/support');
  await agentPage.getByRole('link', { name: /Support inbox/ }).click();
  await expect(agentPage).toHaveURL(/\/admin\/support/);
  await agentPage.goto(`/admin/support?id=${ticket.id}`);
  await agentPage.getByRole('textbox', { name: 'Message', exact: true }).fill('Here is the answer');
  await agentPage.getByRole('button', { name: 'Send as support' }).click();
  await expect(agentPage.getByText('Here is the answer')).toBeVisible();
  for (const path of ['/admin', '/admin/audit', '/admin/flags', '/admin/operations']) {
    await agentPage.goto(path);
    await expect(agentPage).toHaveURL(/\/dashboard/);
  }
  await customerPage.goto(`/support?id=${ticket.id}`);
  await expect(customerPage.getByText('Here is the answer')).toBeVisible();
  await agentPage.close();
  await customerPage.close();
});

test('files: crop, rename, roll back, trash, restore and purge', async ({ page }) => {
  test.skip(!modules.files, 'Files disabled');
  await register(page, 'media');
  await page.goto('/files');
  const png = { create: { width: 200, height: 100, channels: 3 as const, background: '#336699' } };
  const buffer = await sharp(png).png().toBuffer();
  await upload(page, 'Upload a file', { name: 'photo.png', mimeType: 'image/png', buffer });

  await page.getByRole('button', { name: 'photo.png', exact: true }).click();
  const dialog = page.getByRole('dialog');
  const image = dialog.getByRole('img', { name: 'photo.png' });
  await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(200);
  await dialog.getByLabel('left').fill('25');
  await dialog.getByLabel('bottom').fill('50');
  await dialog.getByRole('button', { name: 'Save copy' }).click();
  await expect(dialog).toBeHidden();
  const link = page.getByRole('link', { name: 'Download photo-edit.webp' });
  const copy = await page.request.get((await link.getAttribute('href')) as string);
  expect(await sharp(await copy.body()).metadata()).toMatchObject({
    format: 'webp',
    width: 150,
    height: 50,
  });

  await page.getByRole('button', { name: 'photo.png', exact: true }).click();
  await dialog.getByLabel('File name').fill('renamed.png');
  await dialog.getByLabel('Folder (empty = root)').fill('Holidays');
  await dialog.getByRole('button', { name: 'Rename or move' }).click();
  await expect(page.getByRole('button', { name: 'renamed.png', exact: true })).toBeVisible();

  await page.goto('/history?kind=files');
  await expect(page.getByRole('deletion').first()).toHaveText('photo.png');
  await page.getByRole('button', { name: 'Restore' }).click();
  await expect(page.getByRole('heading', { name: /^photo\.png/ }).first()).toBeVisible();

  await page.goto('/files');
  const href = (await page
    .getByRole('link', { name: 'Download photo.png' })
    .getAttribute('href')) as string;
  const remove = page.getByRole('button', { name: 'Delete photo.png' });
  await remove.click();
  await expect(remove).toBeHidden();
  expect((await page.request.get(href)).status()).toBe(404);

  await page.goto('/history?kind=files&trash=1');
  await page.getByRole('button', { name: 'Restore' }).click();
  await expect(page.getByText('No results')).toBeVisible();
  const restored = await page.request.get(href);
  expect(Buffer.compare(await restored.body(), buffer)).toBe(0);

  await page.goto('/files');
  await remove.click();
  await expect(remove).toBeHidden();
  await page.goto('/history?kind=files&trash=1');
  await page.getByRole('button', { name: 'Delete permanently' }).click();
  await expect(page.getByText('No results')).toBeVisible();
  const id = href.split('/').at(-1);
  expect(await query('SELECT 1 FROM stored_file WHERE id = $1', [id])).toHaveLength(0);
});

test('command palette runs actions', async ({ page }) => {
  await register(page, 'palette');
  const search = page.getByRole('dialog').getByRole('searchbox');
  const run = async (text: string) => {
    await expect(async () => {
      await page.keyboard.press('ControlOrMeta+k');
      await expect(search).toBeVisible({ timeout: 1000 });
    }).toPass();
    await search.fill(text);
    await expect(
      page.getByRole('dialog').getByRole('button', { name: text }).first(),
    ).toBeVisible();
    await search.press('Enter');
  };

  // From another page, then from the dashboard itself.
  await page.goto('/settings');
  for (const title of ['First from palette', 'Second from palette']) {
    await run('New item');
    await page.getByLabel('Title').fill(title);
    await page.getByRole('button', { name: 'Create', exact: true }).click();
    await expect(page.getByRole('row', { name: new RegExp(title) })).toBeVisible();
  }
  if (modules.support) {
    await run('New ticket');
    await expect(page.getByRole('textbox', { name: 'Subject', exact: true })).toBeVisible();
  }
  await run('Passer en français');
  await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
  await run('Déconnexion');
  await expect(page).toHaveURL(/:\d+\/$/);
});

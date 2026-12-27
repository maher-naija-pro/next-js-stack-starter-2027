import { expect, test } from '@playwright/test';

import { getEmailLink, query, register, upload } from './helpers';

test('items: create, search, filter, sort, paginate, import and export', async ({ page }) => {
  await register(page, 'items');
  const total = page.getByTestId('table-total');

  await page.getByRole('button', { name: 'New item' }).click();
  await page.getByLabel('Title').fill('Rédiger la documentation');
  await page.getByRole('button', { name: 'Create', exact: true }).click();
  await expect(total).toHaveText('1 results');

  const rows = Array.from({ length: 12 }, (_, i) => `Imported ${String(i).padStart(2, '0')},,DONE`);
  await page.getByRole('button', { name: 'Import CSV' }).click();
  await page.getByLabel('CSV file').setInputFiles({
    name: 'items.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(['title,description,status', ...rows, 'x,too short,DONE'].join('\n')),
  });
  await expect(page.getByText('12 rows ready to import, 1 skipped (invalid).')).toBeVisible();
  await page.getByRole('button', { name: 'Import 12 rows' }).click();
  await expect(total).toHaveText('13 results');

  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(page).toHaveURL(/page=2/);
  await expect(page.getByRole('row')).toHaveCount(4);

  await page.getByRole('button', { name: 'Title' }).click();
  await expect(page).toHaveURL(/sort=title/);

  await page.getByRole('combobox', { name: 'Status' }).selectOption('DONE');
  await expect(total).toHaveText('12 results');
  await page.getByRole('searchbox').fill('Imported 03');
  await expect(total).toHaveText('1 results');

  const csv = await page.request.get('/api/items/export?format=csv&filter=DONE');
  expect((await csv.text()).trim().split('\n')).toHaveLength(13);
  const pdf = await page.request.get('/api/items/export?format=pdf');
  expect((await pdf.body()).subarray(0, 5).toString()).toBe('%PDF-');

  // Typo-tolerant search
  await page.getByRole('button', { name: 'Search', exact: true }).click();
  await page.getByRole('dialog').getByRole('searchbox').fill('documantation');
  await expect(page.getByRole('dialog').getByText('Rédiger la documentation')).toBeVisible();
});

test('files stay private to their workspace', async ({ page, browser }) => {
  await register(page, 'files');
  await page.goto('/files');
  await upload(page, 'Upload a file', {
    name: 'contrat été.html',
    mimeType: 'text/html',
    buffer: Buffer.from('<script>alert(1)</script>'),
  });
  await expect(page.getByText('contrat été.html')).toBeVisible();

  const href = (await page
    .getByRole('link', { name: 'Download contrat été.html' })
    .getAttribute('href')) as string;
  const download = await page.request.get(href);
  expect(await download.text()).toBe('<script>alert(1)</script>');
  expect(download.headers()['content-disposition']).toContain('attachment');
  expect(download.headers()['content-security-policy']).toContain('sandbox');

  const stranger = await browser.newPage();
  await register(stranger, 'stranger');
  expect((await stranger.request.get(href)).status()).toBe(404);
  await stranger.close();

  await page.getByRole('button', { name: 'Delete contrat été.html' }).click();
  await expect(page.getByText('contrat été.html')).toBeHidden();
  expect((await page.request.get(href)).status()).toBe(404);
});

test('organization: invite, notify in real time, share items, teams, remove', async ({
  page,
  browser,
}) => {
  const guestPage = await browser.newPage();
  const guest = await register(guestPage, 'guest');
  await guestPage.goto(await getEmailLink(guest.email, /verify-email/));
  await expect(guestPage).toHaveURL(/\/dashboard/);

  const owner = await register(page, 'owner');
  await page.goto('/organization');
  const name = `Org ${Date.now()}`;
  await page.getByLabel('Organization name').fill(name);
  await page.getByRole('button', { name: 'Create organization' }).click();
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();

  await page.getByLabel('Email').fill(guest.email);
  await page.getByRole('button', { name: 'Invite', exact: true }).click();
  await expect(page.getByText('Invitation sent')).toBeVisible();

  // Pushed over SSE: the guest's page is not reloaded.
  await expect(guestPage.getByTestId('unread-count')).toHaveText('1');
  await guestPage.goto(await getEmailLink(guest.email, /accept-invitation/));
  await guestPage.getByRole('button', { name: 'Accept invitation' }).click();
  await expect(guestPage.getByRole('button', { name: 'Switch workspace' })).toContainText(name);
  await expect(page.getByTestId('unread-count')).toHaveText('1');

  await page.goto('/dashboard');
  await page.getByRole('button', { name: 'New item' }).click();
  await page.getByLabel('Title').fill('Shared with the team');
  await page.getByRole('button', { name: 'Create', exact: true }).click();
  await expect(page.getByTestId('table-total')).toHaveText('1 results');
  await guestPage.goto('/dashboard');
  await expect(guestPage.getByRole('row', { name: /Shared with the team/ })).toBeVisible();

  // A plain member cannot manage the organization.
  await guestPage.goto('/organization');
  await expect(guestPage.getByRole('button', { name: 'Invite', exact: true })).toBeHidden();
  const [org] = await query<{ id: string }>('SELECT id FROM organization WHERE name = $1', [name]);
  const forbidden = await guestPage.request.post('/api/auth/organization/delete', {
    data: { organizationId: org?.id },
    headers: { origin: 'http://localhost:5002' },
  });
  expect(forbidden.status()).toBe(403);

  await page.goto('/organization');
  await page.getByRole('textbox', { name: 'Team name' }).fill('Design');
  await page.getByRole('button', { name: 'Create team' }).click();
  await page
    .getByRole('combobox', { name: 'Add a member to Design' })
    .selectOption({ label: guest.name });
  await expect(
    page.getByRole('button', { name: `Remove ${guest.name} from Design` }),
  ).toBeVisible();

  // The only owner cannot delete their account while others depend on the organization.
  const deletion = await page.request.post('/api/auth/delete-user', {
    data: { password: owner.password },
    headers: { origin: 'http://localhost:5002' },
  });
  expect((await deletion.json()).code).toBe('SOLE_ORGANIZATION_OWNER');

  // Access is lost at once, even though the guest still has the organization selected.
  await page.getByRole('button', { name: `Remove ${guest.name}`, exact: true }).click();
  await expect(page.getByText('Member removed')).toBeVisible();
  await guestPage.goto('/dashboard');
  await expect(guestPage.getByRole('button', { name: 'Switch workspace' })).toContainText(
    'Personal',
  );
  await expect(guestPage.getByRole('row', { name: /Shared with the team/ })).toBeHidden();
  await guestPage.close();
});

test('public API: permissions, validation and isolation', async ({ page, request }) => {
  await register(page, 'api');
  await page.goto('/settings');
  await page.getByRole('tab', { name: 'API keys' }).click();

  const createKey = async (name: string, access: string) => {
    await page.getByLabel('Key name').fill(name);
    await page.getByLabel('Access').selectOption(access);
    await page.getByRole('button', { name: 'Create key' }).click();
    const key = (await page.getByTestId('new-api-key').textContent()) as string;
    await page.getByRole('button', { name: 'Close' }).click();
    return { Authorization: `Bearer ${key}` };
  };
  const read = await createKey('reader', 'read');
  const write = await createKey('writer', 'write');

  expect((await request.get('/api/v1/items')).status()).toBe(401);
  expect((await request.post('/api/v1/items', { headers: read, data: {} })).status()).toBe(403);
  expect((await request.post('/api/v1/items', { headers: write, data: {} })).status()).toBe(400);

  const created = await request.post('/api/v1/items', {
    headers: write,
    data: { title: 'From the API' },
  });
  expect(created.status()).toBe(201);
  const { id } = await created.json();
  const patched = await request.patch(`/api/v1/items/${id}`, {
    headers: write,
    data: { status: 'DONE' },
  });
  expect(await patched.json()).toMatchObject({ id, title: 'From the API', status: 'DONE' });
  expect(await (await request.get('/api/v1/items', { headers: read })).json()).toMatchObject({
    total: 1,
  });

  const [foreign] = await query<{ id: string }>(
    `SELECT item.id FROM item JOIN "user" ON "user".id = item."userId"
     WHERE "user".email = 'demo@example.com' LIMIT 1`,
  );
  expect((await request.get(`/api/v1/items/${foreign?.id}`, { headers: read })).status()).toBe(404);

  expect((await request.delete(`/api/v1/items/${id}`, { headers: write })).status()).toBe(204);
  await page.getByRole('button', { name: 'Revoke reader' }).click();
  await expect(page.getByText('API key revoked')).toBeVisible();
  expect((await request.get('/api/v1/items', { headers: read })).status()).toBe(401);
});

import { expect, test } from '@playwright/test';

import { DEMO, getEmailLink, getTotp, query, register, signIn, upload } from './helpers';

test('sign-up sends a verification link that verifies the email', async ({ page }) => {
  const user = await register(page, 'verify');
  await expect(page.getByText('Your email address is not verified yet.')).toBeVisible();

  await page.goto(await getEmailLink(user.email, /verify-email/));
  await expect(page).toHaveURL(/\/dashboard/);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByText('Your email address is not verified yet.')).toBeHidden();
});

test('sign-up without a solved captcha is refused', async ({ request }) => {
  const response = await request.post('/api/auth/sign-up/email', {
    data: { name: 'Bot', email: `bot-${Date.now()}@example.com`, password: 'BotPassword123!' },
  });
  expect(response.status()).toBe(400);
  expect((await response.json()).code).toBe('CAPTCHA_FAILED');
});

test('password reset link sets a new password', async ({ page }) => {
  const user = await register(page, 'reset');
  await page.context().clearCookies();

  await page.goto('/forgot-password');
  await page.getByLabel('Email').fill(user.email);
  await page.getByRole('button', { name: 'Send reset link' }).click();
  await page.goto(await getEmailLink(user.email, /reset-password/));
  await page.getByLabel('New password', { exact: true }).fill('ChangedPassword123!');
  await page.getByLabel('Confirm new password').fill('ChangedPassword123!');
  await page.getByRole('button', { name: 'Update password' }).click();
  await expect(page).toHaveURL(/\/login/);

  await signIn(page, { ...user, password: 'ChangedPassword123!' });
  await expect(page).toHaveURL(/\/dashboard/);
});

test('two-factor authentication: enable, sign in with a code, then with a backup code', async ({
  page,
}) => {
  const user = await register(page, 'totp');
  await page.goto('/settings');
  await page.getByRole('tab', { name: 'Security' }).click();
  await page.getByRole('button', { name: 'Enable' }).click();
  await page.getByLabel('Password', { exact: true }).fill(user.password);
  await page.getByRole('dialog').getByRole('button', { name: 'Enable' }).click();

  const secret = (await page.getByTestId('totp-secret').textContent()) ?? '';
  await page.getByLabel('Verification code').fill(getTotp(secret));
  await page.getByRole('button', { name: 'Verify' }).click();
  const backupCode =
    (await page.getByTestId('backup-codes').locator('li').first().textContent()) ?? '';
  await page.getByRole('button', { name: 'I have saved them' }).click();
  await expect(page.getByTestId('two-factor-status')).toHaveText('Enabled');

  await page.context().clearCookies();
  await signIn(page, user);
  await page.getByLabel('Verification code').fill('000000');
  await page.getByRole('button', { name: 'Verify' }).click();
  await expect(page.getByText('Invalid code.')).toBeVisible();
  await page.getByLabel('Verification code').fill(getTotp(secret));
  await page.getByRole('button', { name: 'Verify' }).click();
  await expect(page).toHaveURL(/\/dashboard/);

  await page.context().clearCookies();
  await signIn(page, user);
  await page.getByRole('button', { name: 'Use a backup code' }).click();
  await page.getByLabel('Backup code').fill(backupCode);
  await page.getByRole('button', { name: 'Verify' }).click();
  await expect(page).toHaveURL(/\/dashboard/);
});

test('passkey: register one and sign in with it', async ({ page }) => {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('WebAuthn.enable');
  await cdp.send('WebAuthn.addVirtualAuthenticator', {
    options: {
      protocol: 'ctap2',
      transport: 'internal',
      hasResidentKey: true,
      hasUserVerification: true,
      isUserVerified: true,
      automaticPresenceSimulation: true,
    },
  });

  await register(page, 'passkey');
  await page.goto('/settings');
  await page.getByRole('tab', { name: 'Security' }).click();
  await page.getByLabel('Name (e.g. MacBook)').fill('Test key');
  await page.getByRole('button', { name: 'Add a passkey' }).click();
  await expect(page.getByText('Test key')).toBeVisible();

  await page.context().clearCookies();
  await page.goto('/login');
  await page.getByRole('button', { name: 'Sign in with a passkey' }).click();
  await expect(page).toHaveURL(/\/dashboard/);
});

test('avatar upload, data export and account deletion', async ({ page }) => {
  const user = await register(page, 'gdpr');
  await page.goto('/settings');

  await upload(page, 'Change picture', 'docs/stack.png');
  await expect(page.getByText('Profile picture updated')).toBeVisible();
  const image = page.getByRole('img', { name: 'Profile picture' });
  await expect(image).toHaveAttribute('src', /\/api\/avatars\//);
  const avatar = await page.request.get((await image.getAttribute('src')) as string);
  expect(avatar.headers()['content-type']).toBe('image/webp');

  const exported = await (await page.request.get('/api/account/export')).json();
  expect(exported.email).toBe(user.email);
  expect(JSON.stringify(exported)).not.toMatch(/"(password|token|secret|key)"/i);

  await page.getByRole('tab', { name: 'Account' }).click();
  await page.getByRole('button', { name: 'Delete my account' }).click();
  await page.getByLabel('Password', { exact: true }).fill('WrongPassword123!');
  await page.getByRole('dialog').getByRole('button', { name: 'Delete my account' }).click();
  await expect(page.getByText('Incorrect password.')).toBeVisible();
  await page.getByLabel('Password', { exact: true }).fill(user.password);
  await page.getByRole('dialog').getByRole('button', { name: 'Delete my account' }).click();
  await expect(page).toHaveURL('/');

  expect(await query('SELECT 1 FROM "user" WHERE email = $1', [user.email])).toHaveLength(0);
  expect(await query('SELECT 1 FROM stored_file WHERE "userId" = $1', [exported.id])).toHaveLength(
    0,
  );
});

test('a revoked session is sent to the login page without a redirect loop', async ({ page }) => {
  await signIn(page, DEMO);
  await expect(page).toHaveURL(/\/dashboard/);
  const cookie = (await page.context().cookies()).find((entry) =>
    entry.name.includes('session_token'),
  );
  await query('DELETE FROM session WHERE token = $1', [
    decodeURIComponent(cookie?.value ?? '').split('.')[0],
  ]);

  await page.goto('/dashboard');
  await expect(page).toHaveURL(/\/login\?callbackUrl/);
  await expect(page.getByRole('button', { name: 'Sign in', exact: true })).toBeVisible();
});

test('the interface switches to French', async ({ page }) => {
  await signIn(page, DEMO);
  await expect(page).toHaveURL(/\/dashboard/);
  await page.getByRole('button', { name: 'Change language' }).click();
  await page.getByRole('menuitem', { name: 'Français' }).click();
  await expect(page.getByRole('heading', { level: 1, name: /Bon retour/ })).toBeVisible();
  await page.goto('/settings');
  await expect(page.getByRole('tab', { name: 'Sécurité' })).toBeVisible();
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: /La stack Next.js/ })).toBeVisible();
});

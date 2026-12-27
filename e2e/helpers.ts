import { createHmac } from 'node:crypto';
import { expect, type FileChooser, type Page } from '@playwright/test';
import { Client } from 'pg';

export const DEMO = { email: 'demo@example.com', password: 'DemoPassword123!' };
export const ADMIN = { email: 'admin@example.com', password: 'AdminPassword123!' };

export async function query<T>(sql: string, values: unknown[] = []): Promise<T[]> {
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    return (await client.query(sql, values)).rows as T[];
  } finally {
    await client.end();
  }
}

export async function signIn(page: Page, user: { email: string; password: string }) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(user.email);
  await page.getByLabel('Password').fill(user.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
}

export async function register(page: Page, prefix: string) {
  const user = {
    name: `E2E ${prefix}`,
    email: `${prefix}-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.com`,
    password: 'E2ePassword123!',
  };
  await page.goto('/register');
  await page.getByLabel('Full name').fill(user.name);
  await page.getByLabel('Email').fill(user.email);
  await page.getByLabel('Password', { exact: true }).fill(user.password);
  await page.getByLabel('Confirm password').fill(user.password);
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page).toHaveURL(/\/dashboard/);
  return user;
}

/** Emails are not delivered in tests: reads the link from the queued message. */
export async function getEmailLink(to: string, pattern: RegExp): Promise<string> {
  let link = '';
  await expect
    .poll(async () => {
      const jobs = await query<{ text: string }>(
        `SELECT data->>'text' AS text FROM pgboss.job
         WHERE name = 'email.send' AND data->>'to' = $1 ORDER BY created_on DESC`,
        [to],
      );
      link =
        jobs
          .flatMap((job) => job.text.match(/https?:\/\/\S+/g) ?? [])
          .find((url) => pattern.test(url)) ?? '';
      return link;
    })
    .toMatch(pattern);
  return link;
}

/** RFC 6238 code for a base32 secret, as an authenticator app computes it. */
export function getTotp(secret: string, now = Date.now()): string {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const bits = [...secret.replace(/=+$/, '')]
    .map((char) => alphabet.indexOf(char).toString(2).padStart(5, '0'))
    .join('');
  const key = Buffer.from((bits.match(/.{8}/g) ?? []).map((byte) => Number.parseInt(byte, 2)));
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(now / 30_000)));
  const digest = createHmac('sha1', key).update(counter).digest();
  const offset = (digest[19] as number) & 0xf;
  return String((digest.readUInt32BE(offset) & 0x7fffffff) % 1e6).padStart(6, '0');
}

/** Clicks an upload button until its file picker opens: a click before hydration does nothing. */
export async function upload(
  page: Page,
  button: string,
  files: Parameters<FileChooser['setFiles']>[0],
) {
  await expect(async () => {
    const chooser = page.waitForEvent('filechooser', { timeout: 1000 });
    await page.getByRole('button', { name: button }).last().click();
    await (await chooser).setFiles(files);
  }).toPass();
}

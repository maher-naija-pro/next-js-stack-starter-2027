import { render } from '@react-email/render';
import type { ReactElement } from 'react';

import { siteConfig } from '@/config/site';
import { ActionEmail } from '@/emails/action-email';
import { format, getMessages, type Locale } from '@/i18n';
import { env } from '@/lib/env';
import { logger } from '@/lib/logger';
import { enqueue, type JobPayloads } from '@/lib/queue';
import { requestId } from '@/lib/request-id';

export type SendEmailInput = {
  to: string;
  subject: string;
  /** React Email template. */
  template: ReactElement;
};

/** Renders the template and queues the email; `deliverEmail` sends it with retries. */
export async function sendEmail({ to, subject, template }: SendEmailInput): Promise<void> {
  const [html, text] = await Promise.all([render(template), render(template, { plainText: true })]);
  await enqueue('email.send', { to, subject, html, text });
}

/**
 * `email.send` job handler.
 * - Uses Resend's HTTP API when `RESEND_API_KEY` is configured (no extra SDK required).
 * - Otherwise logs the email. In production its content is only logged at `debug` level,
 *   because it can contain sign-in and password reset links.
 */
export async function deliverEmail(
  email: JobPayloads['email.send'],
  idempotencyKey: string,
): Promise<void> {
  if (!env.RESEND_API_KEY) {
    const level = env.NODE_ENV === 'production' ? 'debug' : 'info';
    logger[level](
      { to: email.to, subject: email.subject, text: email.text },
      'Email logged locally (set RESEND_API_KEY to deliver via Resend)',
    );
    return;
  }

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
      'Idempotency-Key': idempotencyKey,
      'X-Request-Id': await requestId(),
    },
    body: JSON.stringify({ from: env.EMAIL_FROM, ...email }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) {
    throw new Error(`Email delivery failed (${response.status}): ${await response.text()}`);
  }
}

type ActionEmailKind = 'verifyEmail' | 'resetPassword' | 'invitation';

async function sendActionEmail(
  kind: ActionEmailKind,
  { to, url, locale }: { to: string; url: string; locale: Locale },
  values: Record<string, string> = {},
) {
  const { emails } = getMessages(locale);
  const text = (key: 'Subject' | 'Title' | 'Body' | 'Button') =>
    format(emails[`${kind}${key}`], { app: siteConfig.name, ...values });

  await sendEmail({
    to,
    subject: text('Subject'),
    template: ActionEmail({
      locale,
      appName: siteConfig.name,
      title: text('Title'),
      body: text('Body'),
      buttonLabel: text('Button'),
      url,
      linkHint: emails.linkHint,
      footer: emails.ignore,
    }),
  });
}

export function sendPasswordResetEmail(to: string, url: string, locale: Locale) {
  return sendActionEmail('resetPassword', { to, url, locale });
}

export function sendVerificationEmail(to: string, url: string, locale: Locale) {
  return sendActionEmail('verifyEmail', { to, url, locale });
}

export function sendInvitationEmail(
  to: string,
  url: string,
  locale: Locale,
  values: { inviter: string; organization: string },
) {
  return sendActionEmail('invitation', { to, url, locale }, values);
}

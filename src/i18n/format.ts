import type { Locale } from '@/i18n/config';
import type { Messages } from '@/i18n/messages/en';

/** Fills the `{name}` placeholders of a message. */
export function format(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (placeholder, name: string) =>
    name in values ? String(values[name]) : placeholder,
  );
}

/** Dates are shown in UTC so that the server and the browser always render the same text. */
export function formatDate(date: Date | string, locale: Locale): string {
  return new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' }).format(
    new Date(date),
  );
}

export function formatDateTime(date: Date | string, locale: Locale): string {
  return new Intl.DateTimeFormat(locale, {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'UTC',
  }).format(new Date(date));
}

/** Translates an error by its code; the raw message is never shown for unknown codes. */
export function translateError(
  messages: Pick<Messages, 'errorCodes' | 'errors'>,
  error: { code?: string; message?: string } | null | undefined,
): string {
  const code = error?.code;
  if (code?.startsWith('YOU_ARE_NOT_ALLOWED_')) return messages.errors.forbidden;
  return code && code in messages.errorCodes
    ? messages.errorCodes[code as keyof Messages['errorCodes']]
    : messages.errors.generic;
}

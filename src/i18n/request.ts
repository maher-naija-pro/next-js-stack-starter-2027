import { DEFAULT_LOCALE, isLocale, LOCALE_COOKIE, type Locale } from '@/i18n/config';

/** Locale of a raw request, for code that runs outside of Next.js's `cookies()` scope. */
export function getRequestLocale(request?: { headers: Headers } | null): Locale {
  const cookie = request?.headers
    .get('cookie')
    ?.split(';')
    .map((entry) => entry.trim().split('='))
    .find(([name]) => name === LOCALE_COOKIE)?.[1];
  return isLocale(cookie) ? cookie : DEFAULT_LOCALE;
}

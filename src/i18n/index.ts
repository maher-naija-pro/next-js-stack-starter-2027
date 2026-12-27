import { DEFAULT_LOCALE, isLocale, type Locale } from '@/i18n/config';
import { en, type Messages } from '@/i18n/messages/en';
import { fr } from '@/i18n/messages/fr';

const dictionaries: Record<Locale, Messages> = {
  en,
  fr,
};

export function getMessages(locale: string | undefined | null = DEFAULT_LOCALE): Messages {
  if (isLocale(locale)) {
    return dictionaries[locale];
  }
  return dictionaries[DEFAULT_LOCALE];
}

export { DEFAULT_LOCALE, isLocale, LOCALE_COOKIE, LOCALES, type Locale } from '@/i18n/config';
export { format, formatDate, formatDateTime, translateError } from '@/i18n/format';
export type { Messages } from '@/i18n/messages/en';

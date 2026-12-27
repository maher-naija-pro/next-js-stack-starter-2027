import { describe, expect, it } from 'vitest';

import { format, getMessages, isLocale, type Messages, translateError } from '@/i18n';
import { getRequestLocale } from '@/i18n/request';

describe('i18n', () => {
  it('validates supported locales', () => {
    expect(isLocale('en')).toBe(true);
    expect(isLocale('fr')).toBe(true);
    expect(isLocale('de')).toBe(false);
    expect(isLocale(undefined)).toBe(false);
  });

  it('returns French dictionary for fr and falls back to English otherwise', () => {
    expect(getMessages('fr').common.signIn).toBe('Connexion');
    expect(getMessages('en').common.signIn).toBe('Sign in');
    expect(getMessages('unknown').common.signIn).toBe('Sign in');
  });

  it('uses the same placeholders in every language', () => {
    const placeholders = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort();
    const en = getMessages('en');
    const fr = getMessages('fr');
    for (const section of Object.keys(en) as Array<keyof Messages>) {
      for (const [key, text] of Object.entries(en[section])) {
        const translated = (fr[section] as Record<string, string>)[key] ?? '';
        expect(placeholders(translated), `${section}.${key}`).toEqual(placeholders(text));
      }
    }
  });

  it('fills placeholders and leaves unknown ones visible', () => {
    expect(format('{a} and {b}', { a: 1 })).toBe('1 and {b}');
  });

  it('translates known error codes and hides unknown errors', () => {
    const messages = getMessages('en');
    expect(translateError(messages, { code: 'INVALID_CODE' })).toBe('Invalid code.');
    expect(translateError(messages, { code: 'P2002' })).toBe(messages.errors.generic);
    expect(translateError(messages, null)).toBe(messages.errors.generic);
  });

  it('reads the locale of a raw request from its cookie', () => {
    const request = (cookie: string) => ({ headers: new Headers({ cookie }) });
    expect(getRequestLocale(request('a=b; app-locale=fr'))).toBe('fr');
    expect(getRequestLocale(request('app-locale=xx'))).toBe('en');
    expect(getRequestLocale(undefined)).toBe('en');
  });
});

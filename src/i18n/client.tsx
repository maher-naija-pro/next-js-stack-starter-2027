'use client';

import { createContext, useContext, useMemo } from 'react';

import { DEFAULT_LOCALE, type Locale } from '@/i18n/config';
import { en, type Messages } from '@/i18n/messages/en';

type I18n = { locale: Locale; messages: Messages };

const I18nContext = createContext<I18n>({ locale: DEFAULT_LOCALE, messages: en });

export function I18nProvider({ locale, messages, children }: I18n & { children: React.ReactNode }) {
  const value = useMemo(() => ({ locale, messages }), [locale, messages]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

/** Client-side counterpart of `getServerMessages()`. */
export function useI18n(): I18n {
  return useContext(I18nContext);
}

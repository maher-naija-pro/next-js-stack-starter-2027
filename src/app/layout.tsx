import type { Metadata } from 'next';
import { Geist, Geist_Mono, Space_Grotesk } from 'next/font/google';
import { NuqsAdapter } from 'nuqs/adapters/next/app';

import { ConsentGate, CookieConsent } from '@/components/cookie-consent';
import { PageViewTracker } from '@/components/page-view-tracker';
import { QueryProvider } from '@/components/query-provider';
import { ThemeProvider } from '@/components/theme-provider';
import { Toaster } from '@/components/ui/sonner';
import { databaseEnabled } from '@/config/features';
import { modules } from '@/config/modules';
import { siteConfig } from '@/config/site';
import { I18nProvider } from '@/i18n/client';
import { getServerMessages } from '@/i18n/server';
import { socialMetadata } from '@/lib/social-metadata';

import './globals.css';

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

const spaceGrotesk = Space_Grotesk({
  variable: '--font-space-grotesk',
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
});

export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.url),
  title: {
    default: `${siteConfig.fullName} — an opinionated, self-host-first foundation`,
    template: `%s | ${siteConfig.name}`,
  },
  description: siteConfig.description,
  ...socialMetadata({ path: '/', title: siteConfig.fullName }),
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const { locale, messages } = await getServerMessages();
  const analyticsActive = modules.analytics && databaseEnabled();

  return (
    <html
      lang={locale}
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} ${spaceGrotesk.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        <ThemeProvider>
          <NuqsAdapter>
            <QueryProvider>
              <I18nProvider locale={locale} messages={messages}>
                <CookieConsent analyticsEnabled={analyticsActive}>
                  {children}
                  {analyticsActive && (
                    <ConsentGate category="analytics">
                      <PageViewTracker />
                    </ConsentGate>
                  )}
                </CookieConsent>
              </I18nProvider>
              <Toaster />
            </QueryProvider>
          </NuqsAdapter>
        </ThemeProvider>
      </body>
    </html>
  );
}

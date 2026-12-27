import { ArrowRight, Layers, Star } from 'lucide-react';
import Link from 'next/link';

import { CookiePreferences } from '@/components/cookie-consent';
import { LocaleSwitcher } from '@/components/locale-switcher';
import { ThemeToggle } from '@/components/theme-toggle';
import { Button } from '@/components/ui/button';
import { authEnabled } from '@/config/features';
import { legalCopy, legalSlugs } from '@/config/legal';
import { modules } from '@/config/modules';
import { siteConfig } from '@/config/site';
import { getMarketingMessages } from '@/i18n/messages/marketing';
import { getServerMessages } from '@/i18n/server';

export default async function MarketingLayout({ children }: { children: React.ReactNode }) {
  const { locale, messages } = await getServerMessages();
  const hasAuth = authEnabled();

  return (
    <div className="flex min-h-full flex-col">
      {/* ---- Sticky glass navbar ---- */}
      <header className="sticky top-0 z-40 border-b border-border/60 bg-background/70 backdrop-blur-xl">
        <div className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between px-6">
          <Link
            href="/"
            className="font-heading flex items-center gap-2 font-semibold tracking-tight"
          >
            <span className="grid size-7 place-items-center rounded-lg bg-primary text-primary-foreground">
              <Layers className="size-4" />
            </span>
            <span>{siteConfig.name}</span>
          </Link>

          <nav className="hidden items-center gap-6 text-sm text-muted-foreground md:flex">
            <a className="transition-colors hover:text-foreground" href="/#core">
              {messages.nav.core}
            </a>
            <a className="transition-colors hover:text-foreground" href="/#optional">
              {messages.nav.optional}
            </a>
            <a className="transition-colors hover:text-foreground" href="/#ai">
              {messages.nav.ai}
            </a>
            <a className="transition-colors hover:text-foreground" href="/#philosophy">
              {messages.nav.philosophy}
            </a>
            <a className="transition-colors hover:text-foreground" href="/#live">
              {messages.nav.live}
            </a>
            {modules.docs && (
              <Link className="transition-colors hover:text-foreground" href="/docs">
                {messages.nav.docs}
              </Link>
            )}
            {modules.blog && (
              <Link className="transition-colors hover:text-foreground" href="/blog">
                {messages.nav.blog}
              </Link>
            )}
          </nav>

          <div className="flex items-center gap-1.5">
            <LocaleSwitcher />
            <ThemeToggle />
            <Button asChild size="sm" variant="ghost" className="hidden sm:inline-flex">
              <a href={siteConfig.links.github} target="_blank" rel="noreferrer">
                <Star className="size-3.5" />
                GitHub
              </a>
            </Button>
            {hasAuth && (
              <>
                <Button asChild size="sm" variant="outline" className="hidden sm:inline-flex">
                  <Link href="/login">{messages.common.signIn}</Link>
                </Button>
                <Button asChild size="sm">
                  <Link href="/dashboard">
                    {messages.common.dashboard}
                    <ArrowRight className="size-3.5" />
                  </Link>
                </Button>
              </>
            )}
          </div>
        </div>
      </header>

      <div className="flex flex-1 flex-col">{children}</div>

      {/* ---- Footer ---- */}
      <footer className="border-t border-border/60">
        <div className="mx-auto flex w-full max-w-6xl flex-col items-center justify-between gap-4 px-6 py-8 text-sm text-muted-foreground sm:flex-row">
          <div className="flex items-center gap-2">
            <span className="grid size-6 place-items-center rounded-md bg-primary text-primary-foreground">
              <Layers className="size-3.5" />
            </span>
            <span>{siteConfig.fullName}</span>
          </div>
          <p>{getMarketingMessages(locale).tagline}</p>
        </div>
        <nav
          aria-label={legalCopy[locale].navigation}
          className="mx-auto flex max-w-6xl flex-wrap justify-center gap-x-5 gap-y-3 px-6 pb-8 text-sm text-muted-foreground sm:justify-start"
        >
          {legalSlugs.map((slug) => (
            <Link key={slug} href={`/${slug}`} className="hover:text-foreground">
              {legalCopy[locale][slug].title}
            </Link>
          ))}
          <CookiePreferences />
        </nav>
      </footer>
    </div>
  );
}

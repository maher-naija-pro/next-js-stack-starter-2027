import type { Metadata } from 'next';

import { CookiePreferences } from '@/components/cookie-consent';
import { type LegalSlug, legalConfig, legalCopy } from '@/config/legal';
import { formatDate } from '@/i18n/format';
import { getServerLocale } from '@/i18n/server';
import { socialMetadata } from '@/lib/social-metadata';

export async function legalMetadata(slug: LegalSlug): Promise<Metadata> {
  const locale = await getServerLocale();
  const { title } = legalCopy[locale][slug];
  const description = `${title} — ${legalConfig.publisher}`;
  return {
    title,
    description,
    ...socialMetadata({ path: `/${slug}`, title, description, locale }),
  };
}

export async function LegalPage({ slug }: { slug: LegalSlug }) {
  const locale = await getServerLocale();
  const copy = legalCopy[locale];
  const { title, sections } = copy[slug];

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-16">
      <h1 className="font-heading text-balance text-3xl font-semibold tracking-tight sm:text-4xl">
        {title}
      </h1>
      <p className="mt-3 text-sm text-muted-foreground">
        {copy.updated} ·{' '}
        <time dateTime={legalConfig.updated}>{formatDate(legalConfig.updated, locale)}</time>
      </p>
      <article className="prose mt-8 max-w-none">
        {sections.map(([heading, text]) => (
          <section key={heading}>
            <h2>{heading}</h2>
            <p>{text}</p>
          </section>
        ))}
        {(slug === 'privacy' || slug === 'cookies') && <CookiePreferences />}
        <h2>{copy.contact}</h2>
        <a href={`mailto:${legalConfig.email}`}>{legalConfig.email}</a>
      </article>
    </main>
  );
}

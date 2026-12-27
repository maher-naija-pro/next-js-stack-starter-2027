import type { Metadata } from 'next';
import type { LegalSlug } from '@/config/legal';
import { siteConfig } from '@/config/site';
import { DEFAULT_LOCALE, type Locale } from '@/i18n/config';

type Preview = {
  path: '/' | '/blog' | `/blog/${string}` | `/${LegalSlug}`;
  title: string;
  description?: string;
  locale?: Locale;
  published?: Date;
};

export const imageSize = { width: 1200, height: 630 };

export function socialMetadata({
  path,
  title,
  description = siteConfig.description,
  locale = DEFAULT_LOCALE,
  published,
}: Preview): Metadata {
  const params = new URLSearchParams({ path, locale });
  const images = [
    {
      url: new URL(`/api/og?${params}`, siteConfig.url),
      alt: `${siteConfig.name} — ${title}`,
      ...imageSize,
    },
  ];
  return {
    openGraph: {
      ...(published
        ? { type: 'article', publishedTime: published.toISOString() }
        : { type: 'website' }),
      siteName: siteConfig.name,
      url: new URL(path, siteConfig.url),
      title,
      description,
      images,
    },
    twitter: { card: 'summary_large_image', title, description, images },
  };
}

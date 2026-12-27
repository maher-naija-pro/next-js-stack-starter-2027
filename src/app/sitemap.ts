import type { MetadataRoute } from 'next';

import { authEnabled } from '@/config/features';
import { modules } from '@/config/modules';
import { siteConfig } from '@/config/site';
import { docsSource, getBlogPosts } from '@/lib/source';

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  return [
    {
      url: siteConfig.url,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 1,
    },
    ...(authEnabled()
      ? [
          {
            url: `${siteConfig.url}/login`,
            lastModified: now,
            changeFrequency: 'monthly' as const,
            priority: 0.5,
          },
          {
            url: `${siteConfig.url}/register`,
            lastModified: now,
            changeFrequency: 'monthly' as const,
            priority: 0.5,
          },
        ]
      : []),
    ...['terms', 'privacy', 'cookies', 'legal'].map((path) => ({
      url: `${siteConfig.url}/${path}`,
    })),
    ...(modules.docs ? docsSource.getPages() : []).map((page) => ({
      url: `${siteConfig.url}${page.url}`,
    })),
    ...(modules.blog ? [{ url: `${siteConfig.url}/blog` }] : []),
    ...(modules.blog ? getBlogPosts() : []).map((post) => ({
      url: `${siteConfig.url}${post.url}`,
      lastModified: post.data.date,
    })),
  ];
}

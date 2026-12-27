import type { MetadataRoute } from 'next';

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
    {
      url: `${siteConfig.url}/login`,
      lastModified: now,
      changeFrequency: 'monthly',
      priority: 0.5,
    },
    {
      url: `${siteConfig.url}/register`,
      lastModified: now,
      changeFrequency: 'monthly',
      priority: 0.5,
    },
    ...docsSource.getPages().map((page) => ({ url: `${siteConfig.url}${page.url}` })),
    { url: `${siteConfig.url}/blog` },
    ...getBlogPosts().map((post) => ({
      url: `${siteConfig.url}${post.url}`,
      lastModified: post.data.date,
    })),
  ];
}

import type { MetadataRoute } from 'next';

import { siteConfig } from '@/config/site';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: [
        '/api/',
        '/dashboard',
        '/files',
        '/organization',
        '/billing',
        '/settings',
        '/admin',
        '/accept-invitation',
      ],
    },
    sitemap: `${siteConfig.url}/sitemap.xml`,
  };
}

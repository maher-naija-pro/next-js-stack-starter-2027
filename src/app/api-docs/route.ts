import { ApiReference } from '@scalar/nextjs-api-reference';

import { siteConfig } from '@/config/site';

/**
 * Interactive API reference. Scalar is loaded from jsDelivr at a pinned version; next.config.ts
 * allows that origin on this page only.
 */
export const GET = ApiReference({
  url: '/api/openapi.json',
  pageTitle: `${siteConfig.name} API`,
  cdn: 'https://cdn.jsdelivr.net/npm/@scalar/api-reference@1.89.0',
  telemetry: false,
});

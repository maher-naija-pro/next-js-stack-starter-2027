import { createMDX } from 'fumadocs-mdx/next';
import type { NextConfig } from 'next';

const isProd = process.env.NODE_ENV === 'production';

/** `extraOrigin` is allowed for scripts, styles and fonts, on the pages that need it only. */
function getContentSecurityPolicy(extraOrigin = ''): string {
  // Next.js inline hydration scripts + dev HMR require unsafe-inline (and unsafe-eval in dev)
  const scripts = isProd ? "'unsafe-inline'" : "'unsafe-inline' 'unsafe-eval'";
  return [
    "default-src 'self'",
    `script-src 'self' ${scripts} ${extraOrigin}`,
    `style-src 'self' 'unsafe-inline' ${extraOrigin}`,
    "img-src 'self' data: blob: https:",
    "font-src 'self' data: https:",
    "connect-src 'self' https:",
    // ALTCHA solves its proof-of-work in workers created from blobs.
    "worker-src 'self' blob:",
    "object-src 'none'",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ]
    .map((directive) => directive.trim())
    .join('; ');
}

const securityHeaders = [
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
  { key: 'X-DNS-Prefetch-Control', value: 'on' },
  ...(isProd
    ? [
        {
          key: 'Strict-Transport-Security',
          value: 'max-age=63072000; includeSubDomains; preload',
        },
      ]
    : []),
  { key: 'Content-Security-Policy', value: getContentSecurityPolicy() },
];

const nextConfig: NextConfig = {
  output: 'standalone',
  poweredByHeader: false,
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'avatars.githubusercontent.com' },
      { protocol: 'https', hostname: 'lh3.googleusercontent.com' },
    ],
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: securityHeaders,
      },
      {
        // Scalar API reference (src/app/api-docs/route.ts)
        source: '/api-docs',
        headers: [
          {
            key: 'Content-Security-Policy',
            value: getContentSecurityPolicy('https://cdn.jsdelivr.net'),
          },
        ],
      },
      {
        // Uploaded content is never allowed to run scripts on our origin. Set here because these
        // headers take precedence over the ones of the route handlers.
        source: '/api/:type(files|avatars)/:id',
        headers: [{ key: 'Content-Security-Policy', value: "default-src 'none'; sandbox" }],
      },
    ];
  },
};

// Compiles the MDX files of content/ (docs and blog).
const withMDX = createMDX();

export default withMDX(nextConfig);

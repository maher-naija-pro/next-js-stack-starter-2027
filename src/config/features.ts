// Server-side switches read at runtime. Unlike `modules.ts`, they depend on where the app runs:
// without PostgreSQL, only the public site is served. Client components receive them as props.

/** Unset: off on Vercel, where the app is deployed as a showcase, and on everywhere else. */
function isOn(value: string | undefined): boolean {
  return value ? value === 'true' : process.env.VERCEL !== '1';
}

/** Everything stored in PostgreSQL, including background jobs, analytics and the contact form. */
export function databaseEnabled(): boolean {
  return isOn(process.env.DATABASE_ENABLED);
}

/** Better Auth, and everything behind a sign-in or an API key. Needs the database. */
export function authEnabled(): boolean {
  return databaseEnabled() && isOn(process.env.AUTH_ENABLED);
}

// An allowlist: a route added later stays closed until it is known to work without the feature.
const PUBLIC_ROUTES = [
  '/legal',
  '/terms',
  '/privacy',
  '/cookies',
  '/blog',
  '/docs',
  '/api-docs',
  '/api/openapi.json',
  '/api/docs-search',
  '/api/errors',
  '/api/example',
  '/api/health',
  '/api/og',
];
const DATABASE_ROUTES = ['/api/altcha', '/api/track'];

/** Whether a route can work with the enabled features. */
export function isRouteAvailable(pathname: string): boolean {
  if (authEnabled() || pathname === '/') return true;
  // Files of `public/` and generated metadata: robots.txt, sitemap.xml, manifest.webmanifest…
  if (/^\/[^/]+\.[a-z0-9]+$/i.test(pathname)) return true;
  return [...PUBLIC_ROUTES, ...(databaseEnabled() ? DATABASE_ROUTES : [])].some(
    (base) => pathname === base || pathname.startsWith(`${base}/`),
  );
}

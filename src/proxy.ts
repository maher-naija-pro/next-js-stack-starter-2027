import { getSessionCookie } from 'better-auth/cookies';
import { type NextRequest, NextResponse } from 'next/server';

const PROTECTED_PREFIXES = [
  '/dashboard',
  '/files',
  '/organization',
  '/billing',
  '/settings',
  '/admin',
  '/accept-invitation',
];
const AUTH_ROUTES = ['/login', '/register'];

/**
 * Next.js 16 Proxy (replaces legacy `middleware.ts`).
 * Performs fast optimistic cookie checks for redirects; actual authorization
 * is always enforced server-side via `requireAuth()` / `requireRole()`.
 */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const hasSessionCookie = Boolean(getSessionCookie(request));

  const isProtected = PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );

  if (isProtected && !hasSessionCookie) {
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('callbackUrl', `${pathname}${search}`);
    return NextResponse.redirect(loginUrl);
  }

  const isAuthRoute = AUTH_ROUTES.some((route) => pathname === route);
  // With a callbackUrl, the visitor was sent here because their session is no longer valid even
  // though the cookie is still there: redirecting them back would loop forever.
  if (isAuthRoute && hasSessionCookie && !request.nextUrl.searchParams.has('callbackUrl')) {
    return NextResponse.redirect(new URL('/dashboard', request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/dashboard/:path*',
    '/files/:path*',
    '/organization/:path*',
    '/billing/:path*',
    '/settings/:path*',
    '/admin/:path*',
    '/accept-invitation/:path*',
    '/login',
    '/register',
  ],
};

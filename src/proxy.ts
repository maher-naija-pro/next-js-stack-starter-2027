import { getSessionCookie } from 'better-auth/cookies';
import { type NextRequest, NextResponse } from 'next/server';
import { authEnabled, databaseEnabled, isRouteAvailable } from '@/config/features';
import { isRouteEnabled } from '@/config/modules';
import { maintenanceResponse } from '@/lib/maintenance';
import { requestContext } from '@/lib/request-id';

const PROTECTED_PREFIXES = [
  '/dashboard',
  '/history',
  '/support',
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
export async function proxy(request: NextRequest) {
  const requestId = requestContext.getStore() ?? crypto.randomUUID();
  const headers = new Headers(request.headers);
  headers.set('x-request-id', requestId);
  const pathname = request.nextUrl.pathname;
  const response =
    !isRouteEnabled(pathname) || !isRouteAvailable(pathname)
      ? new NextResponse(null, { status: 404 })
      : ((databaseEnabled() ? await maintenanceResponse(request) : null) ??
        (authEnabled()
          ? checkSession(request, headers)
          : NextResponse.next({ request: { headers } })));
  response.headers.set('x-request-id', requestId);
  return response;
}

function checkSession(request: NextRequest, headers: Headers) {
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

  return NextResponse.next({ request: { headers } });
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|push-sw.js).*)'],
};

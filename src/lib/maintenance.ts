import { getSessionCookie } from 'better-auth/cookies';
import { type NextRequest, NextResponse } from 'next/server';
import { getRequestLocale } from '@/i18n/request';
import { prisma } from '@/lib/prisma';

// Keep the control path reachable without a session, including passkeys and second factors.
const exempt =
  /^\/(?:api\/(?:health(?:\/|$)|altcha$|auth\/(?:get-session|sign-in\/.+|sign-out|callback\/.+|two-factor\/verify-.+|passkey\/(?:generate-authenticate-options|verify-authentication))$|webhooks\/stripe$)|login$)/;

const copy = {
  en: { title: 'Under maintenance', until: 'Expected end:', admin: 'Administrator sign-in' },
  fr: { title: 'Maintenance en cours', until: 'Fin prévue :', admin: 'Connexion administrateur' },
};

export async function maintenanceResponse(request: NextRequest) {
  const path = request.nextUrl.pathname;
  if (exempt.test(path) && !request.headers.has('next-action')) return null;
  const state = await prisma.maintenance.findUnique({ where: { id: 1 } }).catch(() => undefined);
  if (state === undefined)
    return new NextResponse('Service unavailable', {
      status: 503,
      headers: { 'Retry-After': '30' },
    });
  if (!state || state.until.getTime() <= Date.now()) return null;
  if (getSessionCookie(request)) {
    const { auth } = await import('@/lib/auth');
    const session = await auth.api.getSession({ headers: request.headers });
    if (session?.user.role === 'admin') return null;
  }
  const init = {
    status: 503,
    headers: {
      'Cache-Control': 'no-store',
      'Retry-After': String(Math.max(1, Math.ceil((state.until.getTime() - Date.now()) / 1000))),
    },
  };
  if (path.startsWith('/api/'))
    return NextResponse.json(
      { error: 'Maintenance', message: state.message, until: state.until },
      init,
    );
  const text = state.message
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
  const locale = getRequestLocale(request);
  const t = copy[locale];
  // The visitor's time zone is unknown here, so the zone is always displayed.
  const until = new Intl.DateTimeFormat(locale, {
    dateStyle: 'long',
    timeStyle: 'long',
    timeZone: 'UTC',
  }).format(state.until);
  return new NextResponse(
    `<!doctype html><html lang="${locale}"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${t.title}</title><main style="max-width:38rem;margin:15vh auto;padding:2rem;font:1.2rem system-ui"><h1>${t.title}</h1><p>${text}</p><p>${t.until} <time datetime="${state.until.toISOString()}">${until}</time></p><p><a href="/login?callbackUrl=/admin/operations">${t.admin}</a></p></main></html>`,
    { ...init, headers: { ...init.headers, 'Content-Type': 'text/html; charset=utf-8' } },
  );
}

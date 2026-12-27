import { z } from 'zod';
import { modules } from '@/config/modules';
import { siteConfig } from '@/config/site';
import { getVisitorHash, isBot } from '@/lib/analytics';
import { handleApiError } from '@/lib/api-error';
import { readConsent } from '@/lib/consent';
import { prisma } from '@/lib/prisma';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';

const trackSchema = z.object({
  path: z.string().startsWith('/').max(300),
  referrer: z.url().max(2000).optional().catch(undefined),
});

/** Keeps only the site a visitor comes from, and ignores our own pages. */
function getReferrerHost(referrer: string | undefined): string | null {
  if (!referrer) return null;
  const { host } = new URL(referrer);
  return host === new URL(siteConfig.url).host ? null : host;
}

export async function POST(request: Request) {
  try {
    const userAgent = request.headers.get('user-agent');
    const optedOut = request.headers.get('dnt') === '1' || request.headers.get('sec-gpc') === '1';
    if (
      !modules.analytics ||
      optedOut ||
      !readConsent(request.headers.get('cookie'))?.analytics ||
      isBot(userAgent)
    ) {
      return new Response(null, { status: 204 });
    }
    const ip = getClientIp(request);
    if (!(await checkRateLimit(`track:${ip}`)).allowed) {
      return new Response(null, { status: 204 });
    }

    const { path, referrer } = trackSchema.parse(await request.json());
    await prisma.pageView.create({
      data: {
        path,
        referrer: getReferrerHost(referrer),
        visitorHash: getVisitorHash(ip, userAgent ?? ''),
      },
    });
    return new Response(null, { status: 204 });
  } catch (error) {
    return handleApiError(error, { path: '/api/track' });
  }
}

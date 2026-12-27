import { createHmac } from 'node:crypto';

import { env } from '@/lib/env';
import { prisma } from '@/lib/prisma';

/**
 * Cookieless visitor id: it changes every day and the IP address is never stored, so visitors
 * cannot be identified or followed from one day to the next.
 */
export function getVisitorHash(ip: string, userAgent: string, date = new Date()): string {
  const day = date.toISOString().slice(0, 10);
  return createHmac('sha256', env.BETTER_AUTH_SECRET ?? '')
    .update(`${day}|${ip}|${userAgent}`)
    .digest('hex')
    .slice(0, 32);
}

const BOT_PATTERN = /bot|crawl|spider|slurp|headless|lighthouse|preview|curl|wget|python|monitor/i;

export function isBot(userAgent: string | null): boolean {
  return !userAgent || BOT_PATTERN.test(userAgent);
}

export async function getTrafficStats(days: number) {
  const since = new Date(Date.now() - (days - 1) * 24 * 60 * 60 * 1000);
  since.setUTCHours(0, 0, 0, 0);

  const [daily, pages, referrers] = await Promise.all([
    prisma.$queryRaw<Array<{ day: string; views: number; visitors: number }>>`
      SELECT to_char(day, 'YYYY-MM-DD') AS "day",
        count("page_view"."id")::int AS "views",
        count(DISTINCT "page_view"."visitorHash")::int AS "visitors"
      FROM generate_series(
        (now() AT TIME ZONE 'UTC')::date - (${days}::int - 1),
        (now() AT TIME ZONE 'UTC')::date,
        interval '1 day'
      ) AS day
      LEFT JOIN "page_view"
        ON "page_view"."createdAt" >= day AND "page_view"."createdAt" < day + interval '1 day'
      GROUP BY day
      ORDER BY day`,
    prisma.pageView.groupBy({
      by: ['path'],
      where: { createdAt: { gte: since } },
      _count: { path: true },
      orderBy: { _count: { path: 'desc' } },
      take: 10,
    }),
    prisma.pageView.groupBy({
      by: ['referrer'],
      where: { createdAt: { gte: since }, referrer: { not: null } },
      _count: { referrer: true },
      orderBy: { _count: { referrer: 'desc' } },
      take: 10,
    }),
  ]);

  return {
    daily,
    pages: pages.map((row) => ({ label: row.path, count: row._count.path })),
    referrers: referrers.map((row) => ({ label: row.referrer ?? '', count: row._count.referrer })),
  };
}

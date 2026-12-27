import { createHash } from 'node:crypto';
import { flag } from 'flags/next';

import { getServerSession } from '@/lib/auth-server';
import { prisma } from '@/lib/prisma';

/**
 * Declare flags here; their state lives in the `feature_flag` table and is edited in
 * /admin/flags. A flag without a row uses its default.
 */
export const FLAG_DEFINITIONS = {
  'dashboard-charts': { description: 'Activity chart on the dashboard', defaultValue: true },
  'global-search': { description: 'Search dialog (Ctrl/⌘ K) in the header', defaultValue: true },
} satisfies Record<string, { description: string; defaultValue: boolean }>;

export type FlagKey = keyof typeof FLAG_DEFINITIONS;

export const FLAG_KEYS = Object.keys(FLAG_DEFINITIONS) as [FlagKey, ...FlagKey[]];

/** Stable per user and per flag: raising the percentage only ever adds users. */
export function isInRollout(key: string, userId: string | undefined, percent: number): boolean {
  if (percent >= 100) return true;
  if (percent <= 0 || !userId) return false;
  const hash = createHash('sha256').update(`${key}:${userId}`).digest();
  return hash.readUInt32BE(0) % 100 < percent;
}

type Entities = { userId?: string };

function createFlag(key: FlagKey) {
  const { description, defaultValue } = FLAG_DEFINITIONS[key];
  return flag<boolean, Entities>({
    key,
    description,
    defaultValue,
    identify: async () => ({ userId: (await getServerSession())?.user.id }),
    decide: async ({ entities }) => {
      const row = await prisma.featureFlag.findUnique({ where: { key } });
      if (!row) return defaultValue;
      return row.enabled && isInRollout(key, entities?.userId, row.rolloutPercent);
    },
  });
}

export const dashboardChartsFlag = createFlag('dashboard-charts');
export const globalSearchFlag = createFlag('global-search');

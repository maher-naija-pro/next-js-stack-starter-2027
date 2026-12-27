import { z } from 'zod';

import type { Prisma } from '@/generated/prisma/client';
import { isSemanticSearchEnabled } from '@/lib/embeddings';
import { ITEM_STATUSES, type ItemStatus } from '@/lib/item-status';
import { logger } from '@/lib/logger';
import { requirePermission } from '@/lib/permissions';
import { prisma } from '@/lib/prisma';
import { enqueue } from '@/lib/queue';
import { type Workspace, workspaceOwner, workspaceWhere } from '@/lib/workspace';

export const ITEM_SORTS = ['createdAt', 'title', 'status'] as const;

/** Shared by the dashboard, the CSV import and the public API. */
export const itemInputSchema = z.object({
  title: z.string().trim().min(2).max(120),
  description: z.string().trim().max(500).nullish(),
  status: z.enum(ITEM_STATUSES).optional(),
});

export type ItemInput = z.infer<typeof itemInputSchema>;

export type ItemFilters = {
  q?: string;
  status?: ItemStatus | null;
};

export type ItemListParams = ItemFilters & {
  sort?: (typeof ITEM_SORTS)[number];
  order?: 'asc' | 'desc';
  page?: number;
  perPage?: number;
};

export function itemWhere(
  workspace: Workspace,
  { q, status }: ItemFilters = {},
): Prisma.ItemWhereInput {
  return {
    ...workspaceWhere(workspace),
    deletedAt: null,
    ...(status ? { status } : {}),
    ...(q
      ? {
          OR: [
            { title: { contains: q, mode: 'insensitive' } },
            { description: { contains: q, mode: 'insensitive' } },
          ],
        }
      : {}),
  };
}

export async function listItems(workspace: Workspace, params: ItemListParams = {}) {
  const { sort = 'createdAt', order = 'desc', page = 1, perPage = 10 } = params;
  requirePermission(workspace, 'items:read');
  const where = itemWhere(workspace, params);
  const [items, total] = await prisma.$transaction([
    prisma.item.findMany({
      where,
      // The id makes the order total, so rows never repeat or vanish between pages.
      orderBy: [{ [sort]: order }, { id: order }],
      skip: (page - 1) * perPage,
      take: perPage,
    }),
    prisma.item.count({ where }),
  ]);
  return { items, total };
}

export async function getItemStats(workspace: Workspace) {
  const groups = await prisma.item.groupBy({
    by: ['status'],
    where: itemWhere(workspace),
    _count: true,
  });
  const count = (status: ItemStatus) =>
    groups.find((group) => group.status === status)?._count ?? 0;
  return { todo: count('TODO'), inProgress: count('IN_PROGRESS'), done: count('DONE') };
}

/** Items created per day over the last `days` days, including days without any. */
export async function getItemActivity(workspace: Workspace, days = 14) {
  const scope =
    workspace.type === 'organization'
      ? { organizationId: workspace.organizationId, userId: null }
      : { organizationId: null, userId: workspace.userId };
  return prisma.$queryRaw<Array<{ day: string; count: number }>>`
    SELECT to_char(day, 'YYYY-MM-DD') AS "day", count("item"."id")::int AS "count"
    FROM generate_series(
      (now() AT TIME ZONE 'UTC')::date - (${days}::int - 1),
      (now() AT TIME ZONE 'UTC')::date,
      interval '1 day'
    ) AS day
    LEFT JOIN "item"
      ON "item"."deletedAt" IS NULL AND "item"."createdAt" >= day AND "item"."createdAt" < day + interval '1 day'
      AND "item"."organizationId" IS NOT DISTINCT FROM ${scope.organizationId}
      AND (${scope.userId}::text IS NULL OR "item"."userId" = ${scope.userId})
    GROUP BY day
    ORDER BY day`;
}

/** Refreshes the semantic search vector. A queue problem must not fail the write itself. */
async function scheduleEmbedding(itemIds: string[]) {
  if (!isSemanticSearchEnabled()) return;
  try {
    for (const itemId of itemIds) await enqueue('item.embed', { itemId });
  } catch (error) {
    logger.error({ err: error }, 'Could not queue item embedding');
  }
}

export async function createItem(workspace: Workspace, input: ItemInput) {
  requirePermission(workspace, 'items:create');
  const item = await prisma.item.create({
    data: {
      title: input.title,
      description: input.description || null,
      status: input.status,
      ...workspaceOwner(workspace),
    },
  });
  await scheduleEmbedding([item.id]);
  return item;
}

export async function createItems(workspace: Workspace, inputs: ItemInput[]) {
  requirePermission(workspace, 'items:create');
  const items = await prisma.item.createManyAndReturn({
    data: inputs.map((input) => ({
      title: input.title,
      description: input.description || null,
      status: input.status,
      ...workspaceOwner(workspace),
    })),
    select: { id: true },
  });
  await scheduleEmbedding(items.map((item) => item.id));
  return items.length;
}

/** Returns null when the item does not exist in this workspace. */
export async function updateItem(workspace: Workspace, id: string, input: Partial<ItemInput>) {
  requirePermission(workspace, 'items:update');
  const [item] = await prisma.item.updateManyAndReturn({
    where: { id, ...itemWhere(workspace) },
    data: input,
  });
  if (!item) return null;
  if (input.title !== undefined || input.description !== undefined) {
    await scheduleEmbedding([item.id]);
  }
  return item;
}

export async function deleteItem(workspace: Workspace, id: string): Promise<boolean> {
  requirePermission(workspace, 'items:delete');
  const { count } = await prisma.item.updateMany({
    data: { deletedAt: new Date() },
    where: { id, ...itemWhere(workspace) },
  });
  return count > 0;
}

'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { AppError } from '@/lib/api-error';
import { MAX_IMPORT_ROWS } from '@/lib/item-csv';
import { ITEM_STATUSES } from '@/lib/item-status';
import { createItem, createItems, deleteItem, itemInputSchema, updateItem } from '@/lib/items';
import { createAction } from '@/lib/safe-action';
import { getWorkspace } from '@/lib/workspace';

const notFound = () => new AppError('Item not found.', 404, 'NOT_FOUND');

export const createItemAction = createAction(
  { schema: itemInputSchema, requireAuth: true, name: 'createItem' },
  async (input, { session }) => {
    const item = await createItem(await getWorkspace(session), input);
    revalidatePath('/dashboard');
    return { id: item.id };
  },
);

export const updateItemStatusAction = createAction(
  {
    schema: z.object({ id: z.uuid(), status: z.enum(ITEM_STATUSES) }),
    requireAuth: true,
    name: 'updateItemStatus',
  },
  async ({ id, status }, { session }) => {
    if (!(await updateItem(await getWorkspace(session), id, { status }))) throw notFound();
    revalidatePath('/dashboard');
    return { id, status };
  },
);

export const deleteItemAction = createAction(
  { schema: z.object({ id: z.uuid() }), requireAuth: true, name: 'deleteItem' },
  async ({ id }, { session }) => {
    if (!(await deleteItem(await getWorkspace(session), id))) throw notFound();
    revalidatePath('/dashboard');
    return { id };
  },
);

export const importItemsAction = createAction(
  {
    schema: z.object({ rows: z.array(itemInputSchema).min(1).max(MAX_IMPORT_ROWS) }),
    requireAuth: true,
    name: 'importItems',
  },
  async ({ rows }, { session }) => {
    const count = await createItems(await getWorkspace(session), rows);
    revalidatePath('/dashboard');
    return { count };
  },
);

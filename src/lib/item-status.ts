/** Kept apart from `items.ts` so that client components can import it without the database code. */
export const ITEM_STATUSES = ['TODO', 'IN_PROGRESS', 'DONE'] as const;
export type ItemStatus = (typeof ITEM_STATUSES)[number];

export const ITEM_STATUS_LABELS = {
  TODO: 'todo',
  IN_PROGRESS: 'inProgress',
  DONE: 'done',
} as const satisfies Record<ItemStatus, string>;

export const NEXT_ITEM_STATUS: Record<ItemStatus, ItemStatus> = {
  TODO: 'IN_PROGRESS',
  IN_PROGRESS: 'DONE',
  DONE: 'TODO',
};

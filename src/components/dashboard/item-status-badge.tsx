'use client';

import { Badge } from '@/components/ui/badge';
import { useI18n } from '@/i18n/client';
import { ITEM_STATUS_LABELS, type ItemStatus } from '@/lib/item-status';

const VARIANTS = { TODO: 'outline', IN_PROGRESS: 'warning', DONE: 'success' } as const;

export function ItemStatusBadge({ status }: { status: ItemStatus }) {
  const { messages } = useI18n();
  return <Badge variant={VARIANTS[status]}>{messages.dashboard[ITEM_STATUS_LABELS[status]]}</Badge>;
}

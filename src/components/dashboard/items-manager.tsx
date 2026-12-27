'use client';

import { ArrowRightCircle, Download, Trash2 } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { useMemo, useTransition } from 'react';
import { toast } from 'sonner';

import { deleteItemAction, updateItemStatusAction } from '@/app/(app)/dashboard/actions';
import { CreateItemDialog } from '@/components/dashboard/create-item-dialog';
import { ImportItemsDialog } from '@/components/dashboard/import-items-dialog';
import { ItemStatusBadge } from '@/components/dashboard/item-status-badge';
import { createDataColumns, DataTable } from '@/components/data-table';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { format, formatDate } from '@/i18n';
import { useI18n } from '@/i18n/client';
import {
  ITEM_STATUS_LABELS,
  ITEM_STATUSES,
  type ItemStatus,
  NEXT_ITEM_STATUS,
} from '@/lib/item-status';

export type DashboardItem = {
  id: string;
  title: string;
  description: string | null;
  status: ItemStatus;
  createdAt: string;
};

const column = createDataColumns<DashboardItem>();

export function ItemsManager({
  items,
  access,
  ...table
}: {
  access: { create: boolean; update: boolean; remove: boolean; export: boolean };
  items: DashboardItem[];
  total: number;
  sort: string;
  order: 'asc' | 'desc';
  page: number;
}) {
  const { locale, messages } = useI18n();
  const t = messages.dashboard;
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  const columns = useMemo(() => {
    const advance = (item: DashboardItem) => {
      const status = NEXT_ITEM_STATUS[item.status];
      startTransition(async () => {
        const result = await updateItemStatusAction({ id: item.id, status });
        if (!result.ok) toast.error(result.error);
        else toast.success(format(t.moved, { status: t[ITEM_STATUS_LABELS[status]] }));
      });
    };
    const remove = (item: DashboardItem) => {
      startTransition(async () => {
        const result = await deleteItemAction({ id: item.id });
        if (!result.ok) toast.error(result.error);
        else toast.success(t.deleted);
      });
    };

    return column.columns([
      column.accessor('title', {
        header: t.itemTitle,
        cell: ({ row: { original: item } }) => (
          <div className="max-w-md min-w-40">
            <p className="font-medium break-words">{item.title}</p>
            {item.description && (
              <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
                {item.description}
              </p>
            )}
          </div>
        ),
      }),
      column.accessor('status', {
        header: t.itemStatus,
        cell: (cell) => <ItemStatusBadge status={cell.getValue()} />,
      }),
      column.accessor('createdAt', {
        header: t.createdAt,
        cell: (cell) => (
          <span className="text-xs whitespace-nowrap text-muted-foreground">
            {formatDate(cell.getValue(), locale)}
          </span>
        ),
      }),
      column.display({
        id: 'actions',
        header: () => <span className="sr-only">{messages.table.actions}</span>,
        cell: ({ row: { original: item } }) => (
          <div className="flex justify-end gap-1">
            {access.update && (
              <Button
                size="icon-sm"
                variant="ghost"
                disabled={isPending}
                onClick={() => advance(item)}
                aria-label={`${t.advance} : ${item.title}`}
                title={t.advance}
              >
                <ArrowRightCircle />
              </Button>
            )}
            {access.remove && (
              <Button
                size="icon-sm"
                variant="ghost"
                disabled={isPending}
                onClick={() => remove(item)}
                aria-label={format(t.deleteItem, { title: item.title })}
              >
                <Trash2 className="text-muted-foreground hover:text-destructive" />
              </Button>
            )}
          </div>
        ),
      }),
    ]);
  }, [t, messages, locale, isPending, access]);

  const exportUrl = (type: 'csv' | 'pdf') => {
    const params = new URLSearchParams(searchParams);
    params.set('format', type);
    return `/api/items/export?${params}`;
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t.items}</CardTitle>
        <CardDescription>{t.itemsDescription}</CardDescription>
      </CardHeader>
      <CardContent>
        <DataTable
          columns={columns}
          data={items}
          {...table}
          filter={{
            label: t.itemStatus,
            options: ITEM_STATUSES.map((status) => ({
              value: status,
              label: t[ITEM_STATUS_LABELS[status]],
            })),
          }}
          toolbar={
            <>
              {access.export && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button size="sm" variant="outline">
                      <Download />
                      {t.export}
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem asChild>
                      <a href={exportUrl('csv')} download>
                        {t.exportCsv}
                      </a>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                      <a href={exportUrl('pdf')} download>
                        {t.exportPdf}
                      </a>
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
              {access.create && <ImportItemsDialog />}
              {access.create && <CreateItemDialog />}
            </>
          }
        />
      </CardContent>
    </Card>
  );
}

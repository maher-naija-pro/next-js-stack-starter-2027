'use client';

import { useMemo, useTransition } from 'react';
import { toast } from 'sonner';

import { setErrorResolvedAction } from '@/app/(app)/admin/actions';
import { createDataColumns, DataTable } from '@/components/data-table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { formatDateTime } from '@/i18n';
import { useI18n } from '@/i18n/client';

type ErrorRow = {
  id: string;
  source: string;
  name: string;
  message: string;
  stack: string | null;
  path: string | null;
  count: number;
  lastSeenAt: Date;
  resolvedAt: Date | null;
};

const column = createDataColumns<ErrorRow>();

export function ErrorsTable({
  errors,
  ...table
}: {
  errors: ErrorRow[];
  total: number;
  sort: string;
  order: 'asc' | 'desc';
  page: number;
}) {
  const { locale, messages } = useI18n();
  const t = messages.admin;
  const [isPending, startTransition] = useTransition();

  const columns = useMemo(() => {
    const setResolved = (id: string, resolved: boolean) => {
      startTransition(async () => {
        const result = await setErrorResolvedAction({ id, resolved });
        if (!result.ok) toast.error(result.error);
        else toast.success(t.errorUpdated);
      });
    };
    return column.columns([
      column.accessor('message', {
        header: t.error,
        enableSorting: false,
        cell: ({ row: { original: error } }) => (
          <div className="max-w-md min-w-52">
            <p className="font-medium break-words">
              {error.name}: {error.message.slice(0, 200)}
            </p>
            {error.stack && (
              <details className="mt-1 text-xs text-muted-foreground">
                <summary className="cursor-pointer">{t.stack}</summary>
                <pre className="mt-1 max-h-60 overflow-auto rounded-lg bg-muted p-2 font-mono">
                  {error.stack}
                </pre>
              </details>
            )}
          </div>
        ),
      }),
      column.accessor('source', {
        header: t.source,
        enableSorting: false,
        cell: ({ row: { original: error } }) => (
          <div className="flex flex-col gap-1">
            <Badge variant="outline">{error.source}</Badge>
            <span className="max-w-40 truncate font-mono text-xs text-muted-foreground">
              {error.path}
            </span>
          </div>
        ),
      }),
      column.accessor('count', { header: t.occurrences }),
      column.accessor('lastSeenAt', {
        header: t.lastSeen,
        cell: (cell) => (
          <span className="text-xs whitespace-nowrap text-muted-foreground">
            {formatDateTime(cell.getValue(), locale)}
          </span>
        ),
      }),
      column.display({
        id: 'actions',
        header: () => <span className="sr-only">{messages.table.actions}</span>,
        cell: ({ row: { original: error } }) => (
          <Button
            size="sm"
            variant="outline"
            disabled={isPending}
            onClick={() => setResolved(error.id, !error.resolvedAt)}
          >
            {error.resolvedAt ? t.reopen : t.resolve}
          </Button>
        ),
      }),
    ]);
  }, [t, messages, locale, isPending]);

  return (
    <DataTable
      columns={columns}
      data={errors}
      {...table}
      filter={{
        label: messages.dashboard.itemStatus,
        options: [
          { value: 'open', label: t.open },
          { value: 'resolved', label: t.resolved },
        ],
      }}
    />
  );
}

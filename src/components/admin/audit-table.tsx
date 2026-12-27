'use client';

import { useMemo } from 'react';

import { createDataColumns, DataTable } from '@/components/data-table';
import { formatDateTime } from '@/i18n';
import { useI18n } from '@/i18n/client';

type AuditRow = {
  id: string;
  action: string;
  actor: string | null;
  ipAddress: string | null;
  targetId: string | null;
  details: string;
  createdAt: Date;
};

const column = createDataColumns<AuditRow>();

export function AuditTable({
  logs,
  categories,
  ...table
}: {
  logs: AuditRow[];
  categories: string[];
  total: number;
  sort: string;
  order: 'asc' | 'desc';
  page: number;
}) {
  const { locale, messages } = useI18n();
  const t = messages.admin;

  const columns = useMemo(
    () =>
      column.columns([
        column.accessor('createdAt', {
          header: t.date,
          cell: (cell) => (
            <span className="text-xs whitespace-nowrap text-muted-foreground">
              {formatDateTime(cell.getValue(), locale)}
            </span>
          ),
        }),
        column.accessor('action', {
          header: t.action,
          cell: (cell) => <code className="font-mono text-xs">{cell.getValue()}</code>,
        }),
        column.accessor('actor', {
          header: t.actor,
          enableSorting: false,
          cell: (cell) => cell.getValue() ?? '—',
        }),
        column.accessor('targetId', {
          header: t.target,
          enableSorting: false,
          cell: (cell) => (
            <span
              className="block max-w-28 truncate font-mono text-xs"
              title={cell.getValue() ?? ''}
            >
              {cell.getValue() ?? '—'}
            </span>
          ),
        }),
        column.accessor('details', {
          header: t.details,
          enableSorting: false,
          cell: (cell) => (
            <span className="text-xs text-muted-foreground">{cell.getValue() || '—'}</span>
          ),
        }),
        column.accessor('ipAddress', {
          header: t.ip,
          enableSorting: false,
          cell: (cell) => <span className="font-mono text-xs">{cell.getValue() ?? '—'}</span>,
        }),
      ]),
    [t, locale],
  );

  return (
    <DataTable
      columns={columns}
      data={logs}
      {...table}
      filter={{
        label: t.action,
        options: categories.map((category) => ({ value: category, label: `${category}.*` })),
      }}
    />
  );
}

'use client';

import {
  type ColumnDef,
  createColumnHelper,
  type RowData,
  rowPaginationFeature,
  rowSortingFeature,
  type SortingState,
  tableFeatures,
  useTable,
} from '@tanstack/react-table';
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { useQueryStates } from 'nuqs';
import { useEffect, useRef, useState, useTransition } from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { format } from '@/i18n';
import { useI18n } from '@/i18n/client';
import { PAGE_SIZE, tableParsers } from '@/lib/table-params';
import { cn } from '@/lib/utils';

// The server sorts and paginates, so no client-side row model is registered.
const features = tableFeatures({ rowSortingFeature, rowPaginationFeature });

export function createDataColumns<TData extends RowData>() {
  return createColumnHelper<typeof features, TData>();
}

// biome-ignore lint/suspicious/noExplicitAny: each column has its own value type
export type DataColumns<TData extends RowData> = ColumnDef<typeof features, TData, any>[];

type DataTableProps<TData extends RowData> = {
  columns: DataColumns<TData>;
  data: TData[];
  total: number;
  /** Effective state, as validated by `loadTableParams` on the server. */
  sort: string;
  order: 'asc' | 'desc';
  page: number;
  searchable?: boolean;
  filter?: { label: string; options: Array<{ value: string; label: string }> };
  toolbar?: React.ReactNode;
};

/** Table whose search, filter, sort and page live in the URL and are applied by the server. */
export function DataTable<TData extends RowData & { id: string }>({
  columns,
  data,
  total,
  sort,
  order,
  page,
  searchable = true,
  filter,
  toolbar,
}: DataTableProps<TData>) {
  const { messages } = useI18n();
  const t = messages.table;
  const [isPending, startTransition] = useTransition();
  const [params, setParams] = useQueryStates(tableParsers, { shallow: false, startTransition });

  const [search, setSearch] = useState(params.q);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const handleSearch = (value: string) => {
    setSearch(value);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void setParams({ q: value || null, page: null }), 300);
  };

  const sorting: SortingState = [{ id: sort, desc: order === 'desc' }];
  const table = useTable({
    features,
    columns,
    data,
    getRowId: (row) => row.id,
    manualSorting: true,
    manualPagination: true,
    enableSortingRemoval: false,
    rowCount: total,
    state: { sorting, pagination: { pageIndex: page - 1, pageSize: PAGE_SIZE } },
    onSortingChange: (updater) => {
      const next = (typeof updater === 'function' ? updater(sorting) : updater)[0];
      if (next) {
        void setParams({ sort: next.id, order: next.desc ? 'desc' : 'asc', page: null });
      }
    },
  });

  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="flex flex-col gap-3">
      {(searchable || filter || toolbar) && (
        <div className="flex flex-wrap items-center gap-2">
          {searchable && (
            <Input
              type="search"
              value={search}
              onChange={(event) => handleSearch(event.target.value)}
              placeholder={t.search}
              aria-label={t.search}
              className="w-full sm:w-56"
            />
          )}
          {filter && (
            <Select
              value={params.filter}
              onChange={(event) =>
                void setParams({ filter: event.target.value || null, page: null })
              }
              aria-label={filter.label}
            >
              <option value="">
                {filter.label} : {t.all}
              </option>
              {filter.options.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Select>
          )}
          {toolbar && <div className="ml-auto flex flex-wrap items-center gap-2">{toolbar}</div>}
        </div>
      )}

      <Table className={cn('transition-opacity', isPending && 'opacity-60')} aria-busy={isPending}>
        <TableHeader>
          {table.getHeaderGroups().map((group) => (
            <tr key={group.id}>
              {group.headers.map((header) => {
                const direction = header.column.getIsSorted();
                const label = header.isPlaceholder ? null : <table.FlexRender header={header} />;
                return (
                  <TableHead
                    key={header.id}
                    aria-sort={
                      direction ? (direction === 'asc' ? 'ascending' : 'descending') : undefined
                    }
                  >
                    {header.column.getCanSort() ? (
                      <button
                        type="button"
                        onClick={header.column.getToggleSortingHandler()}
                        className="inline-flex cursor-pointer items-center gap-1 rounded hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                      >
                        {label}
                        {direction === 'asc' ? (
                          <ArrowUp className="size-3" />
                        ) : direction === 'desc' ? (
                          <ArrowDown className="size-3" />
                        ) : (
                          <ArrowUpDown className="size-3 opacity-50" />
                        )}
                      </button>
                    ) : (
                      label
                    )}
                  </TableHead>
                );
              })}
            </tr>
          ))}
        </TableHeader>
        <TableBody>
          {table.getRowModel().rows.map((row) => (
            <TableRow key={row.id}>
              {row.getAllCells().map((cell) => (
                <TableCell key={cell.id}>
                  <table.FlexRender cell={cell} />
                </TableCell>
              ))}
            </TableRow>
          ))}
          {data.length === 0 && (
            <tr>
              <TableCell
                colSpan={columns.length}
                className="py-10 text-center text-muted-foreground"
              >
                {t.empty}
              </TableCell>
            </tr>
          )}
        </TableBody>
      </Table>

      <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
        <span data-testid="table-total">{format(t.results, { count: total })}</span>
        <div className="flex items-center gap-2">
          <span>{format(t.page, { page, pages })}</span>
          <Button
            variant="outline"
            size="icon-sm"
            aria-label={t.previous}
            disabled={page <= 1 || isPending}
            onClick={() => void setParams({ page: page - 1 })}
          >
            <ChevronLeft />
          </Button>
          <Button
            variant="outline"
            size="icon-sm"
            aria-label={t.next}
            disabled={page >= pages || isPending}
            onClick={() => void setParams({ page: page + 1 })}
          >
            <ChevronRight />
          </Button>
        </div>
      </div>
    </div>
  );
}

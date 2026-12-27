import {
  createLoader,
  parseAsInteger,
  parseAsString,
  parseAsStringLiteral,
  type SearchParams,
} from 'nuqs/server';

export const PAGE_SIZE = 10;

/** URL state shared by every server-side table (see `DataTable`). */
export const tableParsers = {
  q: parseAsString.withDefault(''),
  page: parseAsInteger.withDefault(1),
  sort: parseAsString.withDefault(''),
  order: parseAsStringLiteral(['asc', 'desc'] as const).withDefault('desc'),
  filter: parseAsString.withDefault(''),
};

const load = createLoader(tableParsers);

export type TableParams<TSort extends string, TFilter extends string> = {
  q: string;
  page: number;
  sort: TSort;
  order: 'asc' | 'desc';
  filter: TFilter | null;
};

/** Reads the table state from the URL, keeping only allowed sort columns and filter values. */
export async function loadTableParams<TSort extends string, TFilter extends string = never>(
  searchParams: Promise<SearchParams> | URLSearchParams,
  allowed: { sorts: readonly [TSort, ...TSort[]]; filters?: readonly TFilter[] },
): Promise<TableParams<TSort, TFilter>> {
  const params = await load(searchParams as Promise<SearchParams>);
  return {
    q: params.q.trim().slice(0, 100),
    page: Math.min(Math.max(1, params.page), 100_000),
    sort: allowed.sorts.find((sort) => sort === params.sort) ?? allowed.sorts[0],
    order: params.order,
    filter: allowed.filters?.find((filter) => filter === params.filter) ?? null,
  };
}

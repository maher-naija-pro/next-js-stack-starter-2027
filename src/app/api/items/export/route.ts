import { getServerMessages } from '@/i18n/server';
import { apiError, handleApiError } from '@/lib/api-error';
import { requireApiSession } from '@/lib/auth-server';
import { toItemsCsv } from '@/lib/item-csv';
import { renderItemReport } from '@/lib/item-report';
import { ITEM_STATUSES } from '@/lib/item-status';
import { ITEM_SORTS, listItems } from '@/lib/items';
import { requirePermission } from '@/lib/permissions';
import { checkRateLimit } from '@/lib/rate-limit';
import { loadTableParams } from '@/lib/table-params';
import { getWorkspace } from '@/lib/workspace';

const MAX_ROWS = { csv: 10_000, pdf: 1_000 };

/** Exports the items as currently filtered and sorted in the dashboard. */
export async function GET(request: Request) {
  try {
    const session = await requireApiSession();
    const limit = await checkRateLimit(`export:${session.user.id}`);
    if (!limit.allowed) return apiError('Too many requests', 429);

    const searchParams = new URL(request.url).searchParams;
    const type = searchParams.get('format') === 'pdf' ? 'pdf' : 'csv';
    const workspace = await getWorkspace(session);
    requirePermission(workspace, 'items:export');
    const { q, filter, sort, order } = await loadTableParams(searchParams, {
      sorts: ITEM_SORTS,
      filters: ITEM_STATUSES,
    });
    const { items } = await listItems(workspace, {
      q,
      status: filter,
      sort,
      order,
      perPage: MAX_ROWS[type],
    });

    const headers = {
      'Content-Disposition': `attachment; filename="items.${type}"`,
      'Cache-Control': 'private, no-store',
    };
    if (type === 'csv') {
      // The BOM makes Excel read the file as UTF-8.
      return new Response(`\uFEFF${toItemsCsv(items)}`, {
        headers: { ...headers, 'Content-Type': 'text/csv; charset=utf-8' },
      });
    }
    const { locale, messages } = await getServerMessages();
    const pdf = await renderItemReport(items, {
      locale,
      messages,
      workspace:
        workspace.type === 'organization'
          ? workspace.organizationName
          : messages.common.personalWorkspace,
    });
    return new Response(new Uint8Array(pdf), {
      headers: { ...headers, 'Content-Type': 'application/pdf' },
    });
  } catch (error) {
    return handleApiError(error, { path: '/api/items/export' });
  }
}

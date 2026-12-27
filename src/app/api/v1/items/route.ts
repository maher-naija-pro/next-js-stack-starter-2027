import { apiOk } from '@/lib/api-error';
import { withApiKey } from '@/lib/api-v1';
import { createItemSchema, itemQuerySchema, serializeItem } from '@/lib/api-v1-schemas';
import { createItem, listItems } from '@/lib/items';

export const GET = withApiKey('read', async (request, workspace) => {
  const query = itemQuerySchema.parse(Object.fromEntries(new URL(request.url).searchParams));
  const { items, total } = await listItems(workspace, query);
  return apiOk({
    data: items.map(serializeItem),
    page: query.page,
    perPage: query.perPage,
    total,
  });
});

export const POST = withApiKey('write', async (request, workspace) => {
  const input = createItemSchema.parse(await request.json());
  return apiOk(serializeItem(await createItem(workspace, input)), { status: 201 });
});

import { AppError, apiOk } from '@/lib/api-error';
import { withApiKey } from '@/lib/api-v1';
import { itemPathSchema, serializeItem, updateItemSchema } from '@/lib/api-v1-schemas';
import { deleteItem, updateItem } from '@/lib/items';
import { prisma } from '@/lib/prisma';
import { workspaceWhere } from '@/lib/workspace';

type Context = { params: Promise<{ id: string }> };

const notFound = () => new AppError('Item not found', 404, 'NOT_FOUND');

/** A malformed id cannot match anything: same answer as an unknown one. */
async function readId({ params }: Context): Promise<string> {
  const parsed = itemPathSchema.safeParse(await params);
  if (!parsed.success) throw notFound();
  return parsed.data.id;
}

export const GET = withApiKey<Context>('read', async (_request, workspace, context) => {
  const id = await readId(context);
  const item = await prisma.item.findFirst({
    where: { id, deletedAt: null, ...workspaceWhere(workspace) },
  });
  if (!item) throw notFound();
  return apiOk(serializeItem(item));
});

export const PATCH = withApiKey<Context>('write', async (request, workspace, context) => {
  const id = await readId(context);
  const item = await updateItem(workspace, id, updateItemSchema.parse(await request.json()));
  if (!item) throw notFound();
  return apiOk(serializeItem(item));
});

export const DELETE = withApiKey<Context>('write', async (_request, workspace, context) => {
  if (!(await deleteItem(workspace, await readId(context)))) throw notFound();
  return new Response(null, { status: 204 });
});

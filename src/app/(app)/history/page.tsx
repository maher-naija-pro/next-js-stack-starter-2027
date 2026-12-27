import { revalidatePath } from 'next/cache';
import Link from 'next/link';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { modules } from '@/config/modules';
import { getServerMessages } from '@/i18n/server';
import { requireAuth } from '@/lib/auth-server';
import { env } from '@/lib/env';
import { documentWhere, purgeDocuments } from '@/lib/files';
import { updateItem } from '@/lib/items';
import { can, requirePermission } from '@/lib/permissions';
import { prisma } from '@/lib/prisma';
import { getWorkspace, type Workspace, workspaceWhere } from '@/lib/workspace';

const PER_PAGE = 20;
const kinds = ['items', 'files'] as const;
type Kind = (typeof kinds)[number];
type Change = { field: string; before: string | null; after: string | null };
type Entry = { id: string; title: string; date: Date; changes: Change[] };

function visibleKinds(workspace: Workspace): Kind[] {
  return kinds.filter(
    (kind) => (kind === 'items' || modules.files) && can(workspace, `${kind}:read`),
  );
}

async function change(form: FormData) {
  'use server';
  const workspace = await getWorkspace(await requireAuth('/history'));
  const scope = workspaceWhere(workspace);
  const { id, kind, operation } = z
    .object({
      id: z.uuid(),
      kind: z.enum(kinds),
      operation: z.enum(['rollback', 'restore', 'purge']),
    })
    .parse(Object.fromEntries(form));
  requirePermission(workspace, `${kind}:read`);
  requirePermission(workspace, operation === 'rollback' ? `${kind}:update` : `${kind}:delete`);

  const trashed = { ...scope, id, deletedAt: { not: null } };
  if (kind === 'items') {
    if (operation === 'rollback') {
      const { itemId, title, description, status } = await prisma.itemVersion.findFirstOrThrow({
        where: { id, item: { ...scope, deletedAt: null } },
      });
      await updateItem(workspace, itemId, { title, description, status });
    } else if (operation === 'restore') {
      await prisma.item.updateMany({ where: trashed, data: { deletedAt: null } });
    } else await prisma.item.deleteMany({ where: trashed });
  } else if (operation === 'rollback') {
    const { fileId, name, folder } = await prisma.storedFileVersion.findFirstOrThrow({
      where: { id, file: documentWhere(workspace) },
    });
    await prisma.storedFile.updateMany({
      where: { id: fileId, ...documentWhere(workspace) },
      data: { name, folder },
    });
  } else if (operation === 'restore') {
    await prisma.storedFile.updateMany({ where: trashed, data: { deletedAt: null } });
  } else await purgeDocuments(trashed);

  revalidatePath('/history');
  revalidatePath(kind === 'items' ? '/dashboard' : '/files');
}

async function loadEntries(
  workspace: Workspace,
  kind: Kind,
  trash: boolean,
  page: number,
): Promise<Entry[]> {
  const scope = workspaceWhere(workspace);
  // One more than displayed, to know whether there is a next page.
  const pagination = { skip: (page - 1) * PER_PAGE, take: PER_PAGE + 1 };
  if (trash) {
    const query = {
      where: { ...scope, deletedAt: { not: null } },
      orderBy: [{ deletedAt: 'desc' as const }, { id: 'desc' as const }],
      ...pagination,
    };
    const rows =
      kind === 'items'
        ? await prisma.item.findMany(query)
        : (await prisma.storedFile.findMany(query)).map((file) => ({ ...file, title: file.name }));
    return rows.map(({ id, title, deletedAt }) => ({
      id,
      title,
      date: deletedAt as Date,
      changes: [],
    }));
  }
  const orderBy = [{ createdAt: 'desc' as const }, { id: 'desc' as const }];
  if (kind === 'items') {
    const versions = await prisma.itemVersion.findMany({
      where: { item: { ...scope, deletedAt: null } },
      include: { item: true },
      orderBy,
      ...pagination,
    });
    return versions.map((version) => ({
      id: version.id,
      title: version.item.title,
      date: version.createdAt,
      changes: (['title', 'description', 'status'] as const).map((field) => ({
        field,
        before: version[field],
        after: version.item[field],
      })),
    }));
  }
  const versions = await prisma.storedFileVersion.findMany({
    where: { file: documentWhere(workspace) },
    include: { file: true },
    orderBy,
    ...pagination,
  });
  return versions.map((version) => ({
    id: version.id,
    title: version.file.name,
    date: version.createdAt,
    changes: [
      { field: 'name', before: version.name, after: version.file.name },
      { field: 'folder', before: `/${version.folder}`, after: `/${version.file.folder}` },
    ],
  }));
}

export default async function History({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; trash?: string; kind?: string }>;
}) {
  const workspace = await getWorkspace(await requireAuth('/history'));
  const { locale, messages } = await getServerMessages();
  const available = visibleKinds(workspace);
  if (!available.length) return <p>{messages.errors.forbidden}</p>;

  const fr = locale === 'fr';
  const params = await searchParams;
  const trash = params.trash === '1';
  const kind = available.find((value) => value === params.kind) ?? available[0];
  const page = z.coerce.number().int().min(1).max(100_000).catch(1).parse(params.page);
  const rows = await loadEntries(workspace, kind, trash, page);
  const entries = rows.slice(0, PER_PAGE);

  const fields: Record<string, string> = {
    title: messages.dashboard.itemTitle,
    description: 'Description',
    status: messages.dashboard.itemStatus,
    name: messages.common.name,
    folder: fr ? 'Dossier' : 'Folder',
  };
  const href = (next: { kind?: Kind; trash?: boolean; page?: number }) =>
    `/history?kind=${next.kind ?? kind}&trash=${(next.trash ?? trash) ? 1 : 0}&page=${next.page ?? 1}`;
  const tab = (label: string, active: boolean, target: string) => (
    <Link
      key={target}
      aria-current={active ? 'page' : undefined}
      className="underline-offset-4 aria-[current]:font-medium aria-[current]:underline"
      href={target}
    >
      {label}
    </Link>
  );

  return (
    <section className="space-y-4">
      <h1 className="text-2xl font-semibold">{messages.common.history}</h1>
      <nav className="flex gap-4" aria-label={messages.common.history}>
        {tab('Versions', !trash, href({ trash: false }))}
        {tab(fr ? 'Corbeille' : 'Trash', trash, href({ trash: true }))}
      </nav>
      {available.length > 1 && (
        <nav className="flex gap-4 text-sm" aria-label="Type">
          {available.map((value) =>
            tab(
              value === 'items' ? messages.dashboard.items : messages.common.files,
              value === kind,
              href({ kind: value }),
            ),
          )}
        </nav>
      )}
      <p className="text-sm text-muted-foreground">
        {trash
          ? fr
            ? `Suppression définitive après ${env.TRASH_RETENTION_DAYS} jours.`
            : `Permanently deleted after ${env.TRASH_RETENTION_DAYS} days.`
          : fr
            ? 'Ancienne version → version actuelle'
            : 'Previous version → current version'}
      </p>
      {entries.map((entry) => (
        <form action={change} key={entry.id} className="space-y-2 rounded-lg border p-4">
          <h2 className="font-medium break-words">
            {entry.title} · {entry.date.toLocaleString(locale)}
          </h2>
          {entry.changes
            .filter(({ before, after }) => before !== after)
            .map(({ field, before, after }) => (
              <p key={field} className="text-sm break-words">
                {fields[field]}: <del>{before || '—'}</del> → <ins>{after || '—'}</ins>
              </p>
            ))}
          <input type="hidden" name="id" value={entry.id} />
          <input type="hidden" name="kind" value={kind} />
          {can(workspace, trash ? `${kind}:delete` : `${kind}:update`) && (
            <div className="flex flex-wrap gap-2">
              <Button size="sm" name="operation" value={trash ? 'restore' : 'rollback'}>
                {fr ? 'Restaurer' : 'Restore'}
              </Button>
              {trash && (
                <Button size="sm" variant="destructive" name="operation" value="purge">
                  {fr ? 'Supprimer définitivement' : 'Delete permanently'}
                </Button>
              )}
            </div>
          )}
        </form>
      ))}
      {!entries.length && <p>{fr ? 'Aucun résultat' : 'No results'}</p>}
      <div className="flex gap-4">
        {page > 1 && <Link href={href({ page: page - 1 })}>← {fr ? 'Précédent' : 'Previous'}</Link>}
        {rows.length > PER_PAGE && (
          <Link href={href({ page: page + 1 })}>{fr ? 'Suivant' : 'Next'} →</Link>
        )}
      </div>
    </section>
  );
}

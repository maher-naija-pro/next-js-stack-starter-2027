import { revalidatePath } from 'next/cache';
import Link from 'next/link';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { getServerMessages } from '@/i18n/server';
import { requireAuth } from '@/lib/auth-server';
import { env } from '@/lib/env';
import { updateItem } from '@/lib/items';
import { can, requirePermission } from '@/lib/permissions';
import { prisma } from '@/lib/prisma';
import { getWorkspace, workspaceWhere } from '@/lib/workspace';

async function restore(form: FormData) {
  'use server';
  const workspace = await getWorkspace(await requireAuth());
  requirePermission(workspace, 'items:read');
  const scope = workspaceWhere(workspace);
  const id = z.uuid().parse(form.get('id'));
  if (form.has('version')) {
    requirePermission(workspace, 'items:update');
    const { itemId, title, description, status } = await prisma.itemVersion.findFirstOrThrow({
      where: { id, item: { ...scope, deletedAt: null } },
    });
    await updateItem(workspace, itemId, { title, description, status });
  } else {
    requirePermission(workspace, 'items:delete');
    await prisma.item.updateMany({
      where: { ...scope, id, deletedAt: { not: null } },
      data: { deletedAt: null },
    });
  }
  revalidatePath('/history');
  revalidatePath('/dashboard');
}

export default async function History({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; trash?: string }>;
}) {
  const workspace = await getWorkspace(await requireAuth('/history'));
  const { locale, messages } = await getServerMessages();
  if (!can(workspace, 'items:read')) return <p>{messages.errors.forbidden}</p>;
  const fr = locale === 'fr';
  const params = await searchParams;
  const trash = params.trash === '1';
  const page = z.coerce.number().int().min(1).max(100000).catch(1).parse(params.page);
  const scope = workspaceWhere(workspace);
  const pagination = { skip: (page - 1) * 20, take: 21 };
  const items = trash
    ? await prisma.item.findMany({
        where: { ...scope, deletedAt: { not: null } },
        orderBy: [{ deletedAt: 'desc' }, { id: 'desc' }],
        ...pagination,
      })
    : [];
  const versions = trash
    ? []
    : await prisma.itemVersion.findMany({
        where: { item: { ...scope, deletedAt: null } },
        include: { item: true },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        ...pagination,
      });
  const label = fr ? 'Restaurer' : 'Restore';
  const link = (n: number) => `/history?trash=${trash ? 1 : 0}&page=${n}`;
  return (
    <section className="space-y-4">
      <h1 className="text-2xl font-semibold">{messages.common.history}</h1>
      <nav className="flex gap-4">
        <Link
          aria-current={!trash ? 'page' : undefined}
          className="aria-[current]:underline"
          href="/history"
        >
          Versions
        </Link>
        <Link
          aria-current={trash ? 'page' : undefined}
          className="aria-[current]:underline"
          href="/history?trash=1"
        >
          {fr ? 'Corbeille' : 'Trash'}
        </Link>
      </nav>
      <p className="text-sm text-muted-foreground">
        {trash
          ? fr
            ? `Suppression définitive après ${env.TRASH_RETENTION_DAYS} jours.`
            : `Permanently deleted after ${env.TRASH_RETENTION_DAYS} days.`
          : fr
            ? 'Ancienne version → version actuelle'
            : 'Previous version → current version'}
      </p>
      {items.slice(0, 20).map((item) => (
        <form
          className="flex items-center justify-between gap-3 rounded-lg border p-4"
          action={restore}
          key={item.id}
        >
          <span>
            {item.title} · {item.deletedAt?.toLocaleString(locale)}
          </span>
          {can(workspace, 'items:delete') && (
            <Button name="id" value={item.id}>
              {label}
            </Button>
          )}
        </form>
      ))}
      {versions.slice(0, 20).map((v) => (
        <form action={restore} key={v.id} className="space-y-2 rounded-lg border p-4">
          <h2 className="font-medium">
            {v.item.title} · {v.createdAt.toLocaleString(locale)}
          </h2>
          {(['title', 'description', 'status'] as const).map(
            (key) =>
              v[key] !== v.item[key] && (
                <p key={key} className="break-words text-sm">
                  {key}: <del>{v[key] || '—'}</del> → <ins>{v.item[key] || '—'}</ins>
                </p>
              ),
          )}
          <input type="hidden" name="version" value="1" />
          {can(workspace, 'items:update') && (
            <Button name="id" value={v.id}>
              {label}
            </Button>
          )}
        </form>
      ))}
      {!items.length && !versions.length && <p>{fr ? 'Aucun résultat' : 'No results'}</p>}
      <div className="flex gap-4">
        {page > 1 && <Link href={link(page - 1)}>← {fr ? 'Précédent' : 'Previous'}</Link>}
        {items.length + versions.length > 20 && (
          <Link href={link(page + 1)}>{fr ? 'Suivant' : 'Next'} →</Link>
        )}
      </div>
    </section>
  );
}

import type { Metadata } from 'next';
import type { SearchParams } from 'nuqs/server';

import { FilesManager } from '@/components/files/files-manager';
import { PageHeader } from '@/components/page-header';
import { format } from '@/i18n';
import { getServerMessages } from '@/i18n/server';
import { requireAuth } from '@/lib/auth-server';
import { ROOT_FILTER } from '@/lib/file-media';
import { documentWhere, getMaxUploadMb } from '@/lib/files';
import { can } from '@/lib/permissions';
import { prisma } from '@/lib/prisma';
import { loadTableParams, PAGE_SIZE } from '@/lib/table-params';
import { getWorkspace } from '@/lib/workspace';

export async function generateMetadata(): Promise<Metadata> {
  const { messages } = await getServerMessages();
  return { title: messages.common.files };
}

export default async function FilesPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const session = await requireAuth('/files');
  const [workspace, { messages }] = await Promise.all([getWorkspace(session), getServerMessages()]);
  if (!can(workspace, 'files:read')) return <p>{messages.errors.forbidden}</p>;
  const groups = await prisma.storedFile.groupBy({
    by: ['folder'],
    where: documentWhere(workspace),
    orderBy: { folder: 'asc' },
  });
  const folders = groups.map((row) => row.folder || ROOT_FILTER);
  const params = await loadTableParams(searchParams, {
    sorts: ['createdAt', 'name', 'size'],
    filters: folders,
  });
  const where = documentWhere(workspace, params.q, params.filter);
  const [files, total] = await prisma.$transaction([
    prisma.storedFile.findMany({
      where,
      orderBy: [{ [params.sort]: params.order }, { id: params.order }],
      skip: (params.page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        name: true,
        mimeType: true,
        folder: true,
        size: true,
        createdAt: true,
        user: { select: { name: true } },
      },
    }),
    prisma.storedFile.count({ where }),
  ]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={messages.common.files}
        description={format(messages.files.subtitle, {
          workspace:
            workspace.type === 'organization'
              ? workspace.organizationName
              : messages.common.personalWorkspace,
        })}
      />
      <FilesManager
        folders={folders}
        folder={params.filter}
        access={{
          update: can(workspace, 'files:update'),
          create: can(workspace, 'files:create'),
          remove: can(workspace, 'files:delete'),
          export: can(workspace, 'files:export'),
        }}
        files={files.map(({ user, ...file }) => ({ ...file, author: user?.name ?? null }))}
        maxUploadMb={getMaxUploadMb()}
        total={total}
        sort={params.sort}
        order={params.order}
        page={params.page}
      />
    </div>
  );
}

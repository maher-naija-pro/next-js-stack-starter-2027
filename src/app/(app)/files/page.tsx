import type { Metadata } from 'next';
import type { SearchParams } from 'nuqs/server';

import { FilesManager } from '@/components/files/files-manager';
import { PageHeader } from '@/components/page-header';
import { format } from '@/i18n';
import { getServerMessages } from '@/i18n/server';
import { requireAuth } from '@/lib/auth-server';
import { getMaxUploadMb } from '@/lib/files';
import { prisma } from '@/lib/prisma';
import { loadTableParams, PAGE_SIZE } from '@/lib/table-params';
import { getWorkspace, workspaceWhere } from '@/lib/workspace';

export async function generateMetadata(): Promise<Metadata> {
  const { messages } = await getServerMessages();
  return { title: messages.common.files };
}

export default async function FilesPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const session = await requireAuth('/files');
  const [workspace, params, { messages }] = await Promise.all([
    getWorkspace(session),
    loadTableParams(searchParams, { sorts: ['createdAt', 'name', 'size'] }),
    getServerMessages(),
  ]);
  const where = {
    ...workspaceWhere(workspace),
    kind: 'DOCUMENT' as const,
    ...(params.q ? { name: { contains: params.q, mode: 'insensitive' as const } } : {}),
  };
  const [files, total] = await prisma.$transaction([
    prisma.storedFile.findMany({
      where,
      orderBy: [{ [params.sort]: params.order }, { id: params.order }],
      skip: (params.page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        name: true,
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

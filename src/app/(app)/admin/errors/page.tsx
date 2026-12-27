import type { Metadata } from 'next';
import type { SearchParams } from 'nuqs/server';

import { ErrorsTable } from '@/components/admin/errors-table';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import type { Prisma } from '@/generated/prisma/client';
import { getServerMessages } from '@/i18n/server';
import { requireRole } from '@/lib/auth-server';
import { prisma } from '@/lib/prisma';
import { loadTableParams, PAGE_SIZE } from '@/lib/table-params';

export async function generateMetadata(): Promise<Metadata> {
  const { messages } = await getServerMessages();
  return { title: messages.admin.navErrors };
}

export default async function ErrorsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  await requireRole('admin', '/dashboard');
  const [params, { messages }] = await Promise.all([
    loadTableParams(searchParams, {
      sorts: ['lastSeenAt', 'count'],
      filters: ['open', 'resolved'],
    }),
    getServerMessages(),
  ]);
  const contains = { contains: params.q, mode: 'insensitive' as const };
  const where: Prisma.ErrorLogWhereInput = {
    ...(params.filter === 'open' ? { resolvedAt: null } : {}),
    ...(params.filter === 'resolved' ? { resolvedAt: { not: null } } : {}),
    ...(params.q ? { OR: [{ message: contains }, { name: contains }, { path: contains }] } : {}),
  };
  const [errors, total] = await prisma.$transaction([
    prisma.errorLog.findMany({
      where,
      orderBy: [{ [params.sort]: params.order }, { id: params.order }],
      skip: (params.page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    prisma.errorLog.count({ where }),
  ]);

  return (
    <Card>
      <CardHeader>
        <CardTitle>{messages.admin.navErrors}</CardTitle>
        <CardDescription>{messages.admin.errorsDescription}</CardDescription>
      </CardHeader>
      <CardContent>
        <ErrorsTable
          errors={errors}
          total={total}
          sort={params.sort}
          order={params.order}
          page={params.page}
        />
      </CardContent>
    </Card>
  );
}

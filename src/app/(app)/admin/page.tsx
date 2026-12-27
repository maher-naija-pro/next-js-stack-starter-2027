import type { Metadata } from 'next';
import type { SearchParams } from 'nuqs/server';

import { UsersTable } from '@/components/admin/users-table';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import type { Prisma } from '@/generated/prisma/client';
import { getServerMessages } from '@/i18n/server';
import { requireRole } from '@/lib/auth-server';
import { prisma } from '@/lib/prisma';
import { loadTableParams, PAGE_SIZE } from '@/lib/table-params';

export async function generateMetadata(): Promise<Metadata> {
  const { messages } = await getServerMessages();
  return { title: messages.common.admin };
}

const FILTERS = {
  admin: { role: 'admin' },
  support: { role: 'support' },
  banned: { banned: true },
  unverified: { emailVerified: false },
} satisfies Record<string, Prisma.UserWhereInput>;

export default async function AdminPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const session = await requireRole('admin', '/dashboard');
  const [params, { messages }] = await Promise.all([
    loadTableParams(searchParams, {
      sorts: ['createdAt', 'name', 'email'],
      filters: ['admin', 'support', 'banned', 'unverified'],
    }),
    getServerMessages(),
  ]);
  const contains = { contains: params.q, mode: 'insensitive' as const };
  const where: Prisma.UserWhereInput = {
    ...(params.filter ? FILTERS[params.filter] : {}),
    ...(params.q ? { OR: [{ name: contains }, { email: contains }] } : {}),
  };

  const [users, total] = await prisma.$transaction([
    prisma.user.findMany({
      where,
      orderBy: [{ [params.sort]: params.order }, { id: params.order }],
      skip: (params.page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        emailVerified: true,
        banned: true,
        createdAt: true,
        _count: { select: { items: true } },
      },
    }),
    prisma.user.count({ where }),
  ]);

  return (
    <Card>
      <CardHeader>
        <CardTitle>{messages.admin.navUsers}</CardTitle>
        <CardDescription>{messages.admin.usersDescription}</CardDescription>
      </CardHeader>
      <CardContent>
        <UsersTable
          users={users.map(({ _count, ...user }) => ({
            ...user,
            banned: Boolean(user.banned),
            items: _count.items,
            isSelf: user.id === session.user.id,
          }))}
          total={total}
          sort={params.sort}
          order={params.order}
          page={params.page}
        />
      </CardContent>
    </Card>
  );
}

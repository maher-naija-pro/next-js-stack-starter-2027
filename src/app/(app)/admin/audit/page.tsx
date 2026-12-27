import type { Metadata } from 'next';
import type { SearchParams } from 'nuqs/server';

import { AuditTable } from '@/components/admin/audit-table';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import type { Prisma } from '@/generated/prisma/client';
import { format } from '@/i18n';
import { getServerMessages } from '@/i18n/server';
import { RETENTION_DAYS } from '@/jobs/cleanup';
import { requireRole } from '@/lib/auth-server';
import { prisma } from '@/lib/prisma';
import { loadTableParams, PAGE_SIZE } from '@/lib/table-params';

export async function generateMetadata(): Promise<Metadata> {
  const { messages } = await getServerMessages();
  return { title: messages.admin.navAudit };
}

const CATEGORIES = ['auth', 'account', 'api_key', 'admin', 'organization'] as const;

export default async function AuditPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  await requireRole('admin', '/dashboard');
  const [params, { messages }] = await Promise.all([
    loadTableParams(searchParams, { sorts: ['createdAt', 'action'], filters: CATEGORIES }),
    getServerMessages(),
  ]);
  const contains = { contains: params.q, mode: 'insensitive' as const };
  const where: Prisma.AuditLogWhereInput = {
    ...(params.filter ? { action: { startsWith: `${params.filter}.` } } : {}),
    ...(params.q
      ? {
          OR: [
            { action: contains },
            { ipAddress: contains },
            { actor: { OR: [{ name: contains }, { email: contains }] } },
          ],
        }
      : {}),
  };
  const [logs, total] = await prisma.$transaction([
    prisma.auditLog.findMany({
      where,
      orderBy: [{ [params.sort]: params.order }, { id: params.order }],
      skip: (params.page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: { actor: { select: { email: true } } },
    }),
    prisma.auditLog.count({ where }),
  ]);

  return (
    <Card>
      <CardHeader>
        <CardTitle>{messages.admin.navAudit}</CardTitle>
        <CardDescription>
          {format(messages.admin.auditDescription, { days: RETENTION_DAYS.auditLog })}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <AuditTable
          logs={logs.map((log) => ({
            id: log.id,
            action: log.action,
            actor: log.actor?.email ?? null,
            ipAddress: log.ipAddress,
            targetId: log.targetId,
            details: Object.entries((log.metadata ?? {}) as Record<string, unknown>)
              .map(([key, value]) => `${key}: ${value}`)
              .join(', '),
            createdAt: log.createdAt,
          }))}
          categories={[...CATEGORIES]}
          total={total}
          sort={params.sort}
          order={params.order}
          page={params.page}
        />
      </CardContent>
    </Card>
  );
}

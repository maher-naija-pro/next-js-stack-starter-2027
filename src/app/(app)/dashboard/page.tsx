import type { Metadata } from 'next';
import type { SearchParams } from 'nuqs/server';

import { TimeChart } from '@/components/charts/time-chart';
import { ItemsManager } from '@/components/dashboard/items-manager';
import { PageHeader } from '@/components/page-header';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { format } from '@/i18n';
import { getServerMessages } from '@/i18n/server';
import { requireAuth } from '@/lib/auth-server';
import { dashboardChartsFlag } from '@/lib/flags';
import { ITEM_STATUSES } from '@/lib/item-status';
import { getItemActivity, getItemStats, ITEM_SORTS, listItems } from '@/lib/items';
import { can } from '@/lib/permissions';
import { loadTableParams, PAGE_SIZE } from '@/lib/table-params';
import { getWorkspace } from '@/lib/workspace';

export async function generateMetadata(): Promise<Metadata> {
  const { messages } = await getServerMessages();
  return { title: messages.common.dashboard };
}

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const session = await requireAuth('/dashboard');
  const [workspace, params, showCharts, { messages }] = await Promise.all([
    getWorkspace(session),
    loadTableParams(searchParams, { sorts: ITEM_SORTS, filters: ITEM_STATUSES }),
    dashboardChartsFlag(),
    getServerMessages(),
  ]);
  if (!can(workspace, 'items:read')) return <p>{messages.errors.forbidden}</p>;
  const [{ items, total }, stats, activity] = await Promise.all([
    listItems(workspace, { ...params, status: params.filter, perPage: PAGE_SIZE }),
    getItemStats(workspace),
    showCharts ? getItemActivity(workspace) : null,
  ]);

  const t = messages.dashboard;
  const cards = [
    { label: t.todo, hint: t.todoHint, value: stats.todo },
    { label: t.inProgress, hint: t.inProgressHint, value: stats.inProgress },
    { label: t.done, hint: t.doneHint, value: stats.done },
  ];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={format(t.welcome, { name: session.user.name })}
        description={format(t.subtitle, {
          workspace:
            workspace.type === 'organization'
              ? workspace.organizationName
              : messages.common.personalWorkspace,
        })}
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {cards.map((card) => (
          <Card key={card.label} size="sm">
            <CardHeader>
              <CardDescription>{card.label}</CardDescription>
              <CardTitle className="text-2xl">{card.value}</CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground">{card.hint}</CardContent>
          </Card>
        ))}
      </div>

      {activity && (
        <Card>
          <CardHeader>
            <CardTitle>{t.activity}</CardTitle>
          </CardHeader>
          <CardContent>
            <TimeChart
              data={activity}
              series={[{ key: 'count', label: t.activitySeries }]}
              label={t.activity}
            />
          </CardContent>
        </Card>
      )}

      <ItemsManager
        access={{
          create: can(workspace, 'items:create'),
          update: can(workspace, 'items:update'),
          remove: can(workspace, 'items:delete'),
          export: can(workspace, 'items:export'),
        }}
        // Remounted when the workspace changes, so that the search box is cleared.
        key={workspace.type === 'organization' ? workspace.organizationId : 'personal'}
        items={items.map(({ id, title, description, status, createdAt }) => ({
          id,
          title,
          description,
          status,
          createdAt: createdAt.toISOString(),
        }))}
        total={total}
        sort={params.sort}
        order={params.order}
        page={params.page}
      />
    </div>
  );
}

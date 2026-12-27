import type { Metadata } from 'next';

import { TimeChart } from '@/components/charts/time-chart';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { format } from '@/i18n';
import { getServerMessages } from '@/i18n/server';
import { getTrafficStats } from '@/lib/analytics';
import { requireRole } from '@/lib/auth-server';

export async function generateMetadata(): Promise<Metadata> {
  const { messages } = await getServerMessages();
  return { title: messages.admin.navAnalytics };
}

const DAYS = 30;

export default async function AnalyticsPage() {
  await requireRole('admin', '/dashboard');
  const [{ messages }, stats] = await Promise.all([getServerMessages(), getTrafficStats(DAYS)]);
  const t = messages.admin;

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader>
          <CardTitle>{t.navAnalytics}</CardTitle>
          <CardDescription>{format(t.analyticsDescription, { days: DAYS })}</CardDescription>
        </CardHeader>
        <CardContent>
          <TimeChart
            data={stats.daily}
            series={[
              { key: 'views', label: t.views },
              { key: 'visitors', label: t.visitors },
            ]}
            label={t.navAnalytics}
          />
        </CardContent>
      </Card>
      <div className="grid gap-4 md:grid-cols-2">
        <RankingCard title={t.topPages} rows={stats.pages} empty={t.noData} />
        <RankingCard title={t.referrers} rows={stats.referrers} empty={t.noData} />
      </div>
    </div>
  );
}

function RankingCard({
  title,
  rows,
  empty,
}: {
  title: string;
  rows: Array<{ label: string; count: number }>;
  empty: string;
}) {
  const max = rows[0]?.count ?? 1;
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent>
        {rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">{empty}</p>
        ) : (
          <ol className="flex flex-col gap-1">
            {rows.map((row) => (
              <li
                key={row.label}
                className="relative flex justify-between gap-3 px-2 py-1 font-mono text-xs"
              >
                <span
                  aria-hidden="true"
                  className="absolute inset-y-0 left-0 rounded bg-muted"
                  style={{ width: `${(row.count / max) * 100}%` }}
                />
                <span className="relative truncate">{row.label}</span>
                <span className="relative tabular-nums">{row.count}</span>
              </li>
            ))}
          </ol>
        )}
      </CardContent>
    </Card>
  );
}

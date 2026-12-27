'use client';

import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

import { useI18n } from '@/i18n/client';

const COLORS = ['var(--chart-accent)', 'var(--chart-accent-2)'];

export type TimeChartSeries = { key: string; label: string };

/** Daily values. `data` holds a `day` (YYYY-MM-DD) and one number per series. */
export function TimeChart({
  data,
  series,
  label,
}: {
  data: Array<{ day: string } & Record<string, string | number>>;
  series: TimeChartSeries[];
  /** Read by assistive technologies in place of the drawing. */
  label: string;
}) {
  const { locale } = useI18n();
  const formatDay = (day: string) =>
    new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(
      new Date(day),
    );

  return (
    <div role="img" aria-label={label} className="h-56 w-full text-xs">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -20 }}>
          <CartesianGrid vertical={false} stroke="var(--border)" />
          <XAxis
            dataKey="day"
            tickFormatter={formatDay}
            tickLine={false}
            axisLine={false}
            minTickGap={24}
            stroke="var(--muted-foreground)"
          />
          <YAxis
            allowDecimals={false}
            tickLine={false}
            axisLine={false}
            stroke="var(--muted-foreground)"
          />
          <Tooltip
            labelFormatter={(day) => formatDay(String(day))}
            contentStyle={{
              background: 'var(--popover)',
              border: '1px solid var(--border)',
              borderRadius: 8,
              color: 'var(--popover-foreground)',
            }}
          />
          {series.length > 1 && <Legend />}
          {series.map(({ key, label: name }, index) => (
            <Area
              key={key}
              type="monotone"
              dataKey={key}
              name={name}
              stroke={COLORS[index]}
              fill={COLORS[index]}
              fillOpacity={0.15}
              strokeWidth={2}
              isAnimationActive={false}
            />
          ))}
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

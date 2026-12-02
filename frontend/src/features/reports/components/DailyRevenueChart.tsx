import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatMoney } from '@/lib/format';
import type { OutletSummary } from '@/types/api';
import { seriesColor } from '../chartColors';
import { toDailyPoints } from '../daily';
import { shortDay } from '../dates';

/** Revenue per day, one line per outlet. Presentational. */
export function DailyRevenueChart({ summaries }: { summaries: OutletSummary[] }) {
  const points = toDailyPoints(summaries);
  return (
    <div role="img" aria-label="Line chart of daily revenue by outlet" className="h-64">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={points} margin={{ top: 8, right: 8, bottom: 0, left: 8 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" vertical={false} />
          <XAxis
            dataKey="date"
            tickFormatter={(value: string) => shortDay(value)}
            tick={{ fill: 'var(--color-muted)', fontSize: 12 }}
            stroke="var(--color-border)"
          />
          <YAxis
            tick={{ fill: 'var(--color-muted)', fontSize: 12 }}
            stroke="var(--color-border)"
            tickFormatter={(value: number) => new Intl.NumberFormat('en', { notation: 'compact' }).format(value)}
          />
          <Tooltip
            labelFormatter={(value) => shortDay(String(value))}
            formatter={(value) => formatMoney(Number(value))}
            contentStyle={{ background: 'var(--color-surface)', border: '1px solid var(--color-border)' }}
          />
          <Legend />
          {summaries.map((summary, index) => (
            <Line
              key={summary.outlet.slug}
              type="monotone"
              dataKey={summary.outlet.slug}
              name={summary.outlet.name}
              stroke={seriesColor(index)}
              strokeWidth={2}
              dot={false}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

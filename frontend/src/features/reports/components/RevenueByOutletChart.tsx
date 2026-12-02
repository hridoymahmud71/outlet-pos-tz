import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatMoney } from '@/lib/format';
import type { RevenueByOutlet } from '@/types/api';

/** Revenue of each outlet as bars. Presentational: the exact numbers are in the table beside it. */
export function RevenueByOutletChart({ report }: { report: RevenueByOutlet }) {
  const rows = report.outlets.map((outlet) => ({ name: outlet.outlet_name, revenue: Number(outlet.revenue) }));
  return (
    <div role="img" aria-label="Bar chart of revenue by outlet" className="h-64">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} margin={{ top: 8, right: 8, bottom: 0, left: 8 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" vertical={false} />
          <XAxis dataKey="name" tick={{ fill: 'var(--color-muted)', fontSize: 12 }} stroke="var(--color-border)" />
          <YAxis
            tick={{ fill: 'var(--color-muted)', fontSize: 12 }}
            stroke="var(--color-border)"
            tickFormatter={(value: number) => new Intl.NumberFormat('en', { notation: 'compact' }).format(value)}
          />
          <Tooltip
            formatter={(value) => formatMoney(Number(value))}
            contentStyle={{ background: 'var(--color-surface)', border: '1px solid var(--color-border)' }}
          />
          <Bar dataKey="revenue" name="Revenue" fill="var(--color-primary)" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

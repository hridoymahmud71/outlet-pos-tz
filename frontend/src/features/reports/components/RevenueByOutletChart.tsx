import { Bar, BarChart, Cell, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatMoney } from '@/lib/format';
import type { OtherOutlets, OutletRevenue } from '../topOutlets';

interface Props {
  top: OutletRevenue[];
  others: OtherOutlets | null;
}

/** Revenue of the top outlets as bars, plus one grey bar for the rest. Presentational. */
export function RevenueByOutletChart({ top, others }: Props) {
  const rows = [
    ...top.map((outlet) => ({ name: outlet.outlet_name, revenue: Number(outlet.revenue), other: false })),
    ...(others ? [{ name: `Other outlets (${others.count})`, revenue: Number(others.revenue), other: true }] : []),
  ];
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
          <Bar dataKey="revenue" name="Revenue" radius={[4, 4, 0, 0]}>
            {rows.map((row) => (
              <Cell key={row.name} fill={row.other ? 'var(--color-muted)' : 'var(--color-primary)'} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

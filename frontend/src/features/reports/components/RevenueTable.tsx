import { formatMoney } from '@/lib/format';
import type { OtherOutlets, OutletRevenue } from '../topOutlets';

interface Props {
  top: OutletRevenue[];
  others: OtherOutlets | null;
}

/** The exact numbers behind the bar chart; the last row adds up the outlets not shown. Presentational. */
export function RevenueTable({ top, others }: Props) {
  return (
    <div className="table-wrap">
      <table className="table">
        <caption className="sr-only">Revenue by outlet</caption>
        <thead>
          <tr>
            <th>Outlet</th>
            <th className="text-right">Units</th>
            <th className="text-right">Revenue</th>
          </tr>
        </thead>
        <tbody>
          {top.map((outlet) => (
            <tr key={outlet.outlet_slug}>
              <td>{outlet.outlet_name}</td>
              <td className="text-right tabular-nums">{outlet.units}</td>
              <td className="text-right tabular-nums">{formatMoney(outlet.revenue)}</td>
            </tr>
          ))}
          {others && (
            <tr className="text-muted">
              <td>Other outlets ({others.count})</td>
              <td className="text-right tabular-nums">{others.units}</td>
              <td className="text-right tabular-nums">{formatMoney(others.revenue)}</td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

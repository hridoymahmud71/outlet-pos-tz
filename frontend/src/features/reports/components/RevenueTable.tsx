import { formatMoney } from '@/lib/format';
import type { RevenueByOutlet } from '@/types/api';

/** The exact numbers behind the bar chart. Presentational. */
export function RevenueTable({ report }: { report: RevenueByOutlet }) {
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
          {report.outlets.map((outlet) => (
            <tr key={outlet.outlet_slug}>
              <td>{outlet.outlet_name}</td>
              <td className="text-right tabular-nums">{outlet.units}</td>
              <td className="text-right tabular-nums">{formatMoney(outlet.revenue)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

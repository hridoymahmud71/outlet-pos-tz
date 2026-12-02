import { formatMoney } from '@/lib/format';
import type { TopProductsByOutlet } from '@/types/api';

/** The best sellers of every outlet, one small table each. Presentational. */
export function TopProductsPanel({ report }: { report: TopProductsByOutlet }) {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {report.outlets.map((outlet) => (
        <section key={outlet.outlet_slug} className="card p-4">
          <h4 className="mb-2 font-medium">{outlet.outlet_name}</h4>
          {outlet.products.length === 0 ? (
            <p className="text-sm text-muted">No sales in this period.</p>
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th className="w-8">#</th>
                  <th>Product</th>
                  <th className="text-right">Sold</th>
                  <th className="text-right">Revenue</th>
                </tr>
              </thead>
              <tbody>
                {outlet.products.map((product) => (
                  <tr key={product.product_slug}>
                    <td>{product.rank}</td>
                    <td>
                      {product.name}
                      <div className="text-xs text-muted">{product.sku}</div>
                    </td>
                    <td className="text-right tabular-nums">{product.quantity}</td>
                    <td className="text-right tabular-nums">{formatMoney(product.revenue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      ))}
    </div>
  );
}

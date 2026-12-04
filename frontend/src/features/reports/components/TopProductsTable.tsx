import { formatMoney } from '@/lib/format';
import type { TopProduct } from '@/types/api';

/** A small ranked table of best-selling products, or a line saying there were none. Presentational. */
export function TopProductsTable({ products }: { products: TopProduct[] }) {
  if (products.length === 0) return <p className="text-sm text-muted">No sales in this period.</p>;
  return (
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
        {products.map((product) => (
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
  );
}

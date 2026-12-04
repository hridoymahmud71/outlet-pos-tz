import { Link } from '@tanstack/react-router';
import { formatMoney } from '@/lib/format';
import type { Product } from '@/types/api';
import { EntityImage } from '@/components/common/EntityImage';
import { StatusBadge } from '@/components/common/StatusBadge';
import { Button } from '@/components/ui/Button';
import { PRODUCT_TRANSITIONS } from '../status';

interface Props {
  products: Product[];
  onEdit: (product: Product) => void;
  onChangeStatus: (product: Product) => void;
}

/** Presentational: renders rows and reports clicks. No queries, no page state. */
export function ProductsTable({ products, onEdit, onChangeStatus }: Props) {
  return (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr>
            <th>Product</th>
            <th className="hidden md:table-cell">Category</th>
            <th className="text-right">Price</th>
            <th>Status</th>
            <th>
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {products.map((product) => (
            <tr key={product.slug}>
              <td>
                <div className="flex items-center gap-3">
                  <EntityImage kind="product" />
                  <div className="min-w-0">
                    <Link
                      to="/hq/products/$productSlug"
                      params={{ productSlug: product.slug }}
                      className="font-medium text-primary hover:underline"
                    >
                      {product.name}
                    </Link>
                    <div className="text-xs text-muted">
                      {product.sku}
                      {product.barcode ? ` · ${product.barcode}` : ''}
                    </div>
                  </div>
                </div>
              </td>
              <td className="hidden md:table-cell">{product.category}</td>
              <td className="text-right tabular-nums">{formatMoney(product.base_price)}</td>
              <td>
                <StatusBadge status={product.status} />
              </td>
              <td>
                <div className="flex justify-end gap-1">
                  <Button variant="ghost" onClick={() => onEdit(product)}>
                    Edit
                  </Button>
                  {PRODUCT_TRANSITIONS[product.status].length > 0 && (
                    <Button variant="ghost" onClick={() => onChangeStatus(product)}>
                      Status
                    </Button>
                  )}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

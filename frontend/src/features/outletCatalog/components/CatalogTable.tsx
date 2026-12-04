import { formatMoney } from '@/lib/format';
import type { OutletAssignment } from '@/types/api';
import { EntityImage } from '@/components/common/EntityImage';
import { StatusBadge } from '@/components/common/StatusBadge';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';

interface Props {
  assignments: OutletAssignment[];
  onEdit: (assignment: OutletAssignment) => void;
}

/** Presentational: the products an outlet sells, with price, stock and assignment state. */
export function CatalogTable({ assignments, onEdit }: Props) {
  return (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr>
            <th>Product</th>
            <th className="hidden md:table-cell">Status</th>
            <th className="text-right">Price here</th>
            <th className="text-right">Stock</th>
            <th>On sale</th>
            <th>
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {assignments.map((item) => (
            <tr key={item.product_slug}>
              <td>
                <div className="flex items-center gap-3">
                  <EntityImage kind="product" />
                  <div className="min-w-0">
                    <div className="font-medium">{item.name}</div>
                    <div className="text-xs text-muted">{item.sku}</div>
                  </div>
                </div>
              </td>
              <td className="hidden md:table-cell">
                <StatusBadge status={item.product_status} />
              </td>
              <td className="text-right tabular-nums">
                {formatMoney(item.effective_price)}
                {item.price_override && <div className="text-xs text-muted">base {formatMoney(item.base_price)}</div>}
              </td>
              <td className="text-right tabular-nums">
                {item.quantity}
                {item.quantity === 0 ? (
                  <Badge className="ml-2 bg-danger/15 text-danger">Out</Badge>
                ) : (
                  item.low_stock && <Badge className="ml-2 bg-warning/15 text-warning">Low</Badge>
                )}
              </td>
              <td>{item.is_active ? 'Yes' : 'No'}</td>
              <td>
                <div className="flex justify-end">
                  <Button variant="ghost" onClick={() => onEdit(item)}>
                    Edit
                  </Button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

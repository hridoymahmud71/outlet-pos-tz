import { formatDateTime } from '@/lib/format';
import type { StockItem } from '@/types/api';
import { EntityImage } from '@/components/common/EntityImage';
import { StatusBadge } from '@/components/common/StatusBadge';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';

interface Props {
  items: StockItem[];
  /** Holds inventory.manage: the row actions are shown only then. */
  canManage: boolean;
  onAdjust: (item: StockItem) => void;
  onThreshold: (item: StockItem) => void;
}

/** Presentational: one row per product with its stock, and the actions that are allowed. */
export function InventoryTable({ items, canManage, onAdjust, onThreshold }: Props) {
  return (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr>
            <th>Product</th>
            <th className="hidden md:table-cell">Category</th>
            <th className="hidden sm:table-cell">Status</th>
            <th className="text-right">In stock</th>
            <th className="hidden text-right sm:table-cell">Low-stock level</th>
            <th className="hidden lg:table-cell">Updated</th>
            {canManage && (
              <th>
                <span className="sr-only">Actions</span>
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <tr key={item.product_slug}>
              <td>
                <div className="flex items-center gap-3">
                  <EntityImage kind="product" decorative />
                  <div className="min-w-0">
                    <div className="font-medium">{item.name}</div>
                    <div className="text-xs text-muted">{item.sku}</div>
                  </div>
                </div>
              </td>
              <td className="hidden md:table-cell">{item.category}</td>
              <td className="hidden sm:table-cell">
                <StatusBadge status={item.product_status} />
              </td>
              <td className="text-right">
                <span className="font-semibold tabular-nums">{item.quantity}</span>
                {item.quantity === 0 ? (
                  <Badge className="ml-2 bg-surface-2 text-muted">Out</Badge>
                ) : (
                  item.low_stock && <Badge className="ml-2 bg-warning/15 text-warning">Low</Badge>
                )}
              </td>
              <td className="hidden text-right tabular-nums sm:table-cell">{item.low_stock_threshold}</td>
              <td className="hidden text-sm text-muted lg:table-cell">{formatDateTime(item.updated_at)}</td>
              {canManage && (
                <td>
                  <div className="flex justify-end gap-1">
                    <Button variant="ghost" onClick={() => onAdjust(item)} aria-label={`Adjust stock of ${item.name}`}>
                      Adjust
                    </Button>
                    <Button
                      variant="ghost"
                      onClick={() => onThreshold(item)}
                      aria-label={`Change the low-stock level of ${item.name}`}
                    >
                      Level
                    </Button>
                  </div>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

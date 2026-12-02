import { formatMoney } from '@/lib/format';
import type { OutletAssignment } from '@/types/api';
import { Badge } from '@/components/ui/Badge';

interface Props {
  item: OutletAssignment;
  onAdd: (item: OutletAssignment) => void;
}

/** One sellable product as a big button: name, price and how much is left. Presentational. */
export function ProductTile({ item, onAdd }: Props) {
  const soldOut = item.quantity <= 0;
  return (
    <button type="button" className="pos-tile" disabled={soldOut} onClick={() => onAdd(item)}>
      <span className="font-medium leading-snug">{item.name}</span>
      <span className="text-xs text-muted">{item.sku}</span>
      <span className="mt-auto flex items-end justify-between gap-2">
        <span className="font-semibold tabular-nums">{formatMoney(item.effective_price)}</span>
        {soldOut ? (
          <Badge className="bg-surface-2 text-muted">Out of stock</Badge>
        ) : (
          <Badge className={item.low_stock ? 'bg-warning/15 text-warning' : 'bg-success/15 text-success'}>
            {item.low_stock ? `Only ${item.quantity} left` : `${item.quantity} in stock`}
          </Badge>
        )}
      </span>
      {item.clearance && <Badge className="w-fit bg-accent/15 text-accent">Clearance</Badge>}
    </button>
  );
}

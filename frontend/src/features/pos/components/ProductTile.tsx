import { formatMoney } from '@/lib/format';
import type { OutletAssignment } from '@/types/api';
import { EntityImage } from '@/components/common/EntityImage';
import { Badge } from '@/components/ui/Badge';

interface Props {
  item: OutletAssignment;
  /** How many of this product are already in the cart. */
  inCart?: number;
  onAdd: (item: OutletAssignment) => void;
}

/** One sellable product as a big card: picture, name, price and how much is left. Presentational. */
export function ProductTile({ item, inCart = 0, onAdd }: Props) {
  const soldOut = item.quantity <= 0;
  return (
    <button type="button" className="pos-tile" disabled={soldOut} onClick={() => onAdd(item)}>
      <span className="pos-tile-image">
        <EntityImage kind="product" decorative className="size-full rounded-none border-0" />
      </span>
      <span className="pos-tile-body">
        <span className="line-clamp-2 font-medium leading-snug">{item.name}</span>
        <span className="text-xs text-muted">{item.sku}</span>
        <span className="mt-auto flex items-end justify-between gap-2 pt-2">
          <span className="text-lg font-semibold tabular-nums">{formatMoney(item.effective_price)}</span>
          {soldOut ? (
            <Badge className="bg-surface-2 text-muted">Out of stock</Badge>
          ) : (
            <Badge className={item.low_stock ? 'bg-warning/15 text-warning' : 'bg-success/15 text-success'}>
              {item.low_stock ? `Only ${item.quantity} left` : `${item.quantity} in stock`}
            </Badge>
          )}
        </span>
      </span>
      {/* Last in the markup so the name comes first for screen readers; placed over the picture by CSS. */}
      <span className="pos-tile-flags">
        {item.clearance && <Badge className="bg-accent text-primary-foreground">Clearance</Badge>}
        {inCart > 0 && <Badge className="ml-auto bg-primary text-primary-foreground">{inCart} in cart</Badge>}
      </span>
    </button>
  );
}

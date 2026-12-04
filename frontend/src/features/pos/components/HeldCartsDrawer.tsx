import { formatMoney } from '@/lib/format';
import { cartTotal, cartUnits, type Cart } from '@/store/posSlice';
import { Button } from '@/components/ui/Button';
import { Drawer } from '@/components/ui/Drawer';

interface Props {
  open: boolean;
  carts: Cart[];
  /** True when the active cart has items: resuming then swaps it into the held list. */
  activeHasItems: boolean;
  onClose: () => void;
  onResume: (cartId: string) => void;
  onDiscard: (cart: Cart) => void;
}

/** The carts put aside, with what is in each. Presentational. */
export function HeldCartsDrawer({ open, carts, activeHasItems, onClose, onResume, onDiscard }: Props) {
  return (
    <Drawer open={open} onOpenChange={(next) => !next && onClose()} label="Held carts" side="right" className="w-96">
      <div className="space-y-3 p-4">
        <h3 className="text-base font-semibold">Held carts</h3>
        {activeHasItems && carts.length > 0 && (
          <p className="text-xs text-muted">Resuming a cart puts the one you are working on in its place.</p>
        )}
        {carts.length === 0 && <p className="text-sm text-muted">No carts are held.</p>}
        {carts.map((cart, index) => (
          <section key={cart.id} className="card space-y-2 p-3">
            <div className="flex items-baseline justify-between">
              <span className="font-medium">Cart {index + 1}</span>
              <span className="text-sm font-semibold tabular-nums">{formatMoney(cartTotal(cart))}</span>
            </div>
            <p className="text-xs text-muted">
              {cartUnits(cart)} items: {cart.lines.map((line) => `${line.quantity} × ${line.name}`).join(', ')}
            </p>
            <div className="flex gap-2">
              <Button size="sm" onClick={() => onResume(cart.id)} aria-label={`Resume cart ${index + 1}`}>
                Resume
              </Button>
              <Button size="sm" variant="outline" onClick={() => onDiscard(cart)} aria-label={`Discard cart ${index + 1}`}>
                Discard
              </Button>
            </div>
          </section>
        ))}
      </div>
    </Drawer>
  );
}

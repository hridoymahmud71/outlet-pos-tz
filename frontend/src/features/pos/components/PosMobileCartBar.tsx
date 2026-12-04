import { ShoppingCart } from 'lucide-react';
import { formatMoney } from '@/lib/format';
import { cartTotal, cartUnits } from '@/store/posSlice';
import { Button } from '@/components/ui/Button';
import { usePosCart } from '../hooks';

/**
 * On a phone or a small tablet the cart cannot sit beside the products, so this bar stays at the bottom of the
 * screen with what is in the cart and a way to open it. Hidden on large screens, where the cart is always in view.
 */
export function PosMobileCartBar({ outletSlug, onOpen }: { outletSlug: string; onOpen: () => void }) {
  const { active, held } = usePosCart(outletSlug);
  const units = cartUnits(active);
  return (
    <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface p-3 shadow-lg lg:hidden">
      <div className="mx-auto flex max-w-xl items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-sm text-muted">
            {units} {units === 1 ? 'item' : 'items'}
            {held.length > 0 && ` · ${held.length} held`}
          </p>
          <p className="text-lg font-semibold tabular-nums">{formatMoney(cartTotal(active))}</p>
        </div>
        <Button onClick={onOpen} aria-label="View cart">
          <ShoppingCart className="size-4" aria-hidden /> View cart
        </Button>
      </div>
    </div>
  );
}

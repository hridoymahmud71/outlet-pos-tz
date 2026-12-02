import { toApiError } from '@/lib/errors';
import { toast } from '@/lib/toast';
import type { Sale } from '@/types/api';
import { useCheckout, usePosCart } from '../hooks';
import { CartPanel } from './CartPanel';

interface Props {
  outletSlug: string;
  canSell: boolean;
  onShowHeld: () => void;
  /** Asks the page to confirm before the active cart is thrown away. */
  onClearRequest: () => void;
  onSold: (sale: Sale) => void;
}

/** Connects the cart to the carts in the store and to checkout. */
export function PosCart({ outletSlug, canSell, onShowHeld, onClearRequest, onSold }: Props) {
  const cart = usePosCart(outletSlug);
  const checkout = useCheckout(outletSlug);

  const complete = () =>
    checkout.mutate(undefined, {
      onSuccess: onSold,
      onError: (error) => {
        // A shortage or a product that went away: say what, and the fresh stock is already on its way.
        const { message, errors } = toApiError(error);
        toast.error(errors.length ? `${message}: ${errors.join('; ')}` : message);
      },
    });

  return (
    <CartPanel
      cart={cart.active}
      heldCount={cart.held.length}
      canSell={canSell}
      checkingOut={checkout.isPending}
      onQuantity={cart.setQuantity}
      onRemove={cart.remove}
      onPayment={cart.setPayment}
      onHold={cart.hold}
      onClear={onClearRequest}
      onShowHeld={onShowHeld}
      onCheckout={complete}
    />
  );
}

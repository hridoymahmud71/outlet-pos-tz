import { Minus, PauseCircle, Plus, Trash2 } from 'lucide-react';
import { formatMoney } from '@/lib/format';
import { fromCents, toCents } from '@/lib/money';
import { MAX_HELD, cartTotal, cartUnits, type Cart, type PaymentMethod } from '@/store/posSlice';
import { Button } from '@/components/ui/Button';

interface Props {
  cart: Cart;
  heldCount: number;
  /** False when the outlet is not open for sales: checkout is then switched off. */
  canSell: boolean;
  checkingOut: boolean;
  onQuantity: (productSlug: string, quantity: number) => void;
  onRemove: (productSlug: string) => void;
  onPayment: (method: PaymentMethod) => void;
  onHold: () => void;
  onClear: () => void;
  onShowHeld: () => void;
  onCheckout: () => void;
}

const PAYMENTS: { value: PaymentMethod; label: string }[] = [
  { value: 'CASH', label: 'Cash' },
  { value: 'CARD', label: 'Card' },
];

/** The cart beside the products: lines, total, payment and the three actions. Presentational. */
export function CartPanel({
  cart,
  heldCount,
  canSell,
  checkingOut,
  onQuantity,
  onRemove,
  onPayment,
  onHold,
  onClear,
  onShowHeld,
  onCheckout,
}: Props) {
  const empty = cart.lines.length === 0;
  const holdFull = heldCount >= MAX_HELD;

  return (
    <aside aria-label="Cart" className="card flex flex-col p-4 lg:sticky lg:top-4 lg:max-h-[calc(100dvh-6rem)]">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h3 className="text-base font-semibold">
          Cart{!empty && <span className="ml-2 text-sm font-normal text-muted">{cartUnits(cart)} items</span>}
        </h3>
        <Button variant="outline" size="sm" onClick={onShowHeld}>
          Held ({heldCount})
        </Button>
      </div>

      <div className="min-h-24 flex-1 overflow-y-auto">
        {empty ? (
          <p className="py-8 text-center text-sm text-muted">Tap a product to add it.</p>
        ) : (
          cart.lines.map((line) => (
            <div key={line.product_slug} className="cart-line">
              <div className="min-w-0">
                <p className="font-medium leading-snug">{line.name}</p>
                <p className="text-xs text-muted">
                  {formatMoney(line.unit_price)} each · {line.stock} in stock
                </p>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1">
                <div className="stepper">
                  <Button
                    variant="outline"
                    size="sm"
                    aria-label={`Decrease ${line.name}`}
                    onClick={() => onQuantity(line.product_slug, line.quantity - 1)}
                    iconLeft={<Minus className="size-4" />}
                  />
                  <span aria-label={`${line.name} quantity`} className="w-8 text-center tabular-nums">
                    {line.quantity}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    aria-label={`Increase ${line.name}`}
                    disabled={line.quantity >= line.stock}
                    onClick={() => onQuantity(line.product_slug, line.quantity + 1)}
                    iconLeft={<Plus className="size-4" />}
                  />
                </div>
                <span className="text-sm font-semibold tabular-nums">
                  {formatMoney(fromCents(toCents(line.unit_price) * line.quantity))}
                </span>
                <button
                  type="button"
                  aria-label={`Remove ${line.name}`}
                  className="text-xs text-muted hover:text-danger"
                  onClick={() => onRemove(line.product_slug)}
                >
                  Remove
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      <div className="mt-3 space-y-3 border-t border-border pt-3">
        <div className="flex items-baseline justify-between">
          <span className="text-sm text-muted">Total</span>
          <span className="text-2xl font-semibold tabular-nums">{formatMoney(cartTotal(cart))}</span>
        </div>

        <fieldset>
          <legend className="sr-only">Payment method</legend>
          <div className="grid grid-cols-2 gap-2">
            {PAYMENTS.map(({ value, label }) => (
              <label
                key={value}
                className={`flex h-control cursor-pointer items-center justify-center rounded-ui border text-sm font-medium ${
                  cart.payment_method === value ? 'border-primary bg-primary/10 text-primary' : 'border-border'
                }`}
              >
                <input
                  type="radio"
                  name="payment"
                  className="sr-only"
                  checked={cart.payment_method === value}
                  onChange={() => onPayment(value)}
                />
                {label}
              </label>
            ))}
          </div>
        </fieldset>

        <Button className="w-full" disabled={empty || !canSell} loading={checkingOut} onClick={onCheckout}>
          Complete sale
        </Button>
        <div className="grid grid-cols-2 gap-2">
          <Button
            variant="outline"
            disabled={empty || holdFull}
            title={holdFull ? `${MAX_HELD} carts are already held` : undefined}
            onClick={onHold}
            iconLeft={<PauseCircle className="size-4" />}
          >
            Hold
          </Button>
          <Button variant="outline" disabled={empty} onClick={onClear} iconLeft={<Trash2 className="size-4" />}>
            Clear
          </Button>
        </div>
        {holdFull && !empty && (
          <p className="text-xs text-muted">{MAX_HELD} carts are held. Resume or discard one to hold another.</p>
        )}
      </div>
    </aside>
  );
}

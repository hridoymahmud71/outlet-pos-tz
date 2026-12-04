import { useState } from 'react';
import { Drawer } from '@/components/ui/Drawer';
import { PosMobileCartBar } from '@/features/pos/components/PosMobileCartBar';
import { HeldCartsDrawer } from '@/features/pos/components/HeldCartsDrawer';
import { OutletClosedBanner } from '@/features/pos/components/OutletClosedBanner';
import { PosCart } from '@/features/pos/components/PosCart';
import { PosCatalog } from '@/features/pos/components/PosCatalog';
import { PosToolbar } from '@/features/pos/components/PosToolbar';
import { ReceiptDialog } from '@/features/pos/components/ReceiptDialog';
import { useOutletStatus, usePosCart, useScan } from '@/features/pos/hooks';
import { useOutletName } from '@/hooks/useOutletName';
import { usePageTitle } from '@/hooks/usePageTitle';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { usePosPage } from './pos.context';
import { PosProvider } from './PosProvider';

export function PosPage() {
  usePageTitle('Point of sale');
  return (
    <PosProvider>
      <PosPageContent />
    </PosProvider>
  );
}

/** Wires the page context and the carts to the feature components. */
function PosPageContent() {
  const {
    outletSlug,
    filters,
    setFilters,
    heldOpen,
    showHeld,
    hideHeld,
    receipt,
    showReceipt,
    closeReceipt,
    confirm,
    askClear,
    askDiscard,
    closeConfirm,
  } = usePosPage();
  const cart = usePosCart(outletSlug);
  const scan = useScan(outletSlug, cart.add);
  const outletName = useOutletName(outletSlug);
  const status = useOutletStatus(outletSlug);
  const canSell = !status || status === 'ACTIVE';
  // Below the large breakpoint the cart opens from a bar at the bottom instead of sitting beside the products.
  const [cartOpen, setCartOpen] = useState(false);

  return (
    // On a large screen the till fills the window under the header: the products scroll on their own
    // and the cart stays in view. On a phone the products scroll with the page and the cart is a drawer.
    <div className="flex flex-col pb-24 lg:h-[calc(100dvh-8rem)] lg:pb-0">
      <h2 className="sr-only">Point of sale</h2>
      <OutletClosedBanner status={status} />
      <div className="grid gap-4 lg:min-h-0 lg:flex-1 lg:grid-cols-[1fr_22rem]">
        <div className="flex min-w-0 flex-col gap-3 lg:min-h-0">
          <PosToolbar filters={filters} onFilters={setFilters} onScan={scan} />
          <PosCatalog outletSlug={outletSlug} filters={filters} onFilters={setFilters} onAdd={cart.add} />
        </div>
        <div className="hidden lg:block lg:min-h-0">
          <PosCart
            outletSlug={outletSlug}
            canSell={canSell}
            onShowHeld={showHeld}
            onClearRequest={askClear}
            onSold={showReceipt}
          />
        </div>
      </div>

      <PosMobileCartBar outletSlug={outletSlug} onOpen={() => setCartOpen(true)} />
      <Drawer open={cartOpen} onOpenChange={setCartOpen} label="Cart" side="bottom" className="lg:hidden">
        <div className="p-3">
          <PosCart
            outletSlug={outletSlug}
            canSell={canSell}
            onShowHeld={() => {
              setCartOpen(false);
              showHeld();
            }}
            onClearRequest={() => {
              setCartOpen(false);
              askClear();
            }}
            onSold={(sale) => {
              setCartOpen(false);
              showReceipt(sale);
            }}
          />
        </div>
      </Drawer>

      <HeldCartsDrawer
        open={heldOpen}
        carts={cart.held}
        activeHasItems={cart.active.lines.length > 0}
        onClose={hideHeld}
        onResume={(cartId) => {
          cart.resume(cartId);
          hideHeld();
        }}
        onDiscard={(held) => askDiscard(held.id, `cart ${cart.held.findIndex((item) => item.id === held.id) + 1}`)}
      />
      <ReceiptDialog sale={receipt} outletName={outletName} onClose={closeReceipt} />

      <ConfirmDialog
        open={confirm.kind === 'clear'}
        title="Clear this cart?"
        confirmLabel="Clear cart"
        destructive
        onClose={closeConfirm}
        onConfirm={() => {
          cart.clear();
          closeConfirm();
        }}
      >
        Everything in the cart is removed. Held carts are not touched.
      </ConfirmDialog>
      <ConfirmDialog
        open={confirm.kind === 'discard'}
        title={confirm.kind === 'discard' ? `Discard ${confirm.label}?` : 'Discard cart?'}
        confirmLabel="Discard"
        destructive
        onClose={closeConfirm}
        onConfirm={() => {
          if (confirm.kind === 'discard') cart.discard(confirm.cartId);
          closeConfirm();
        }}
      >
        The held cart and everything in it is removed.
      </ConfirmDialog>
    </div>
  );
}

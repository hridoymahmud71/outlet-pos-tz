import { useEffect } from 'react';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useStore } from 'react-redux';
import type { RootState } from '@/store';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import {
  addLine,
  beginCheckout,
  checkoutDone,
  clearCart,
  discardHeld,
  holdCart,
  removeLine,
  resumeCart,
  selectOutletPos,
  setPayment,
  setQuantity,
  syncStock,
  type PaymentMethod,
} from '@/store/posSlice';
import { toast } from '@/lib/toast';
import type { OutletAssignment, OutletStatus } from '@/types/api';
import { createSale } from './api';
import { catalogQuery, categoriesQuery, lookupQuery, posKeys, type CatalogFilters } from './queries';

/** The products of the till, one page at a time: `fetchNextPage` brings the next page from the server. */
export const useCatalog = (outletSlug: string, filters: CatalogFilters) =>
  useInfiniteQuery(catalogQuery(outletSlug, filters));

/** The category tabs, from the server, whatever has or has not been loaded yet. */
export const useCatalogCategories = (outletSlug: string) => useQuery(categoriesQuery(outletSlug));

/**
 * The outlet's carts and every action on them, so components never touch the store directly.
 * The state itself lives in Redux (persisted), so a refresh does not lose a cart.
 */
export const usePosCart = (outletSlug: string) => {
  const dispatch = useAppDispatch();
  const pos = useAppSelector((state) => selectOutletPos(state, outletSlug));
  return {
    active: pos.active,
    held: pos.held,
    add: (item: OutletAssignment) =>
      dispatch(
        addLine({
          outletSlug,
          line: {
            product_slug: item.product_slug,
            sku: item.sku,
            name: item.name,
            unit_price: item.effective_price,
            stock: item.quantity,
          },
        })
      ),
    setQuantity: (product_slug: string, quantity: number) =>
      dispatch(setQuantity({ outletSlug, product_slug, quantity })),
    remove: (product_slug: string) => dispatch(removeLine({ outletSlug, product_slug })),
    setPayment: (payment_method: PaymentMethod) => dispatch(setPayment({ outletSlug, payment_method })),
    clear: () => dispatch(clearCart({ outletSlug })),
    hold: () => dispatch(holdCart({ outletSlug })),
    resume: (cartId: string) => dispatch(resumeCart({ outletSlug, cartId })),
    discard: (cartId: string) => dispatch(discardHeld({ outletSlug, cartId })),
  };
};

/** Keeps the stock on the cart lines in step with the latest catalog. */
export const useSyncCartStock = (outletSlug: string, items: OutletAssignment[] | undefined) => {
  const dispatch = useAppDispatch();
  const store = useStore<RootState>();
  useEffect(() => {
    if (!items) return;
    const stock = Object.fromEntries(items.map((item) => [item.product_slug, item.quantity]));
    const before = selectOutletPos(store.getState(), outletSlug).active.lines;
    dispatch(syncStock({ outletSlug, stock }));
    const after = selectOutletPos(store.getState(), outletSlug).active.lines;
    // The cashier did not touch the cart, so say when stock changed it: cut quantities and removed lines.
    const changes = before.flatMap((line) => {
      const now = after.find((item) => item.product_slug === line.product_slug);
      if (!now) return [`${line.name} was removed (sold out)`];
      if (now.quantity < line.quantity) return [`${line.name} cut from ${line.quantity} to ${now.quantity} (only ${now.stock} left)`];
      return [];
    });
    if (changes.length > 0) toast.warning(`Stock changed: ${changes.join('; ')}.`, { key: 'cart-stock' });
  }, [dispatch, store, outletSlug, items]);
};

/**
 * Checkout. The idempotency key is made once per cart state and reused on a retry, so a lost
 * answer can never charge twice; the cart is emptied only after the server confirms.
 */
export const useCheckout = (outletSlug: string) => {
  const dispatch = useAppDispatch();
  const store = useStore<RootState>();
  const queryClient = useQueryClient();
  const active = useAppSelector((state) => selectOutletPos(state, outletSlug).active);

  return useMutation({
    mutationFn: async () => {
      dispatch(beginCheckout(outletSlug));
      // The key is made inside the store, so read it back from the latest state.
      const cart = selectOutletPos(store.getState(), outletSlug).active;
      return createSale(outletSlug, cart.idempotency_key!, {
        payment_method: active.payment_method,
        items: active.lines.map((line) => ({ product_slug: line.product_slug, quantity: line.quantity })),
      });
    },
    onSuccess: () => {
      dispatch(checkoutDone({ outletSlug }));
    },
    // Stock changed (or a product went away): show the fresh numbers either way.
    onSettled: () => queryClient.invalidateQueries({ queryKey: posKeys.outlet(outletSlug) }),
  });
};

/**
 * Looks a scanned or typed code up straight away (no waiting for the search box to settle).
 * A single match is added to the cart; anything else is explained to the cashier.
 */
export const useScan = (outletSlug: string, add: (item: OutletAssignment) => void) => {
  const queryClient = useQueryClient();
  return async (code: string): Promise<boolean> => {
    const { items } = await queryClient.fetchQuery(lookupQuery(outletSlug, code));
    const exact = items.filter(
      (item) => item.barcode === code || item.sku.toLowerCase() === code.toLowerCase()
    );
    const match = exact.length === 1 ? exact[0] : items.length === 1 ? items[0] : undefined;
    if (!match) {
      toast.error(items.length === 0 ? `No product matches "${code}"` : `More than one product matches "${code}"`);
      return false;
    }
    if (match.quantity <= 0) {
      toast.error(`${match.name} is out of stock`);
      return false;
    }
    add(match);
    return true;
  };
};

/** What the signed-in outlet user own outlet is doing, from the session. Null means not known (an HQ user). */
export const useOutletStatus = (outletSlug: string): OutletStatus | null => {
  const outlet = useAppSelector((state) => state.auth.user?.outlet);
  return outlet && outlet.slug === outletSlug ? outlet.status : null;
};

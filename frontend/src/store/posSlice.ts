import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { fromCents, toCents } from '@/lib/money';

/** One active cart and at most this many held ones, per outlet. */
export const MAX_HELD = 5;

export type PaymentMethod = 'CASH' | 'CARD';

/** What the till needs to show a line. The price is only for display: the server prices the sale. */
export interface CartLine {
  product_slug: string;
  sku: string;
  name: string;
  unit_price: string;
  quantity: number;
  /** Stock when the line was added or last refreshed; the stepper never goes above it. */
  stock: number;
}

export interface Cart {
  id: string;
  lines: CartLine[];
  payment_method: PaymentMethod;
  /** Made when checkout starts and reused on a retry; cleared by any change to the cart. */
  idempotency_key: string | null;
}

export interface OutletPos {
  active: Cart;
  held: Cart[];
}

export interface PosState {
  byOutlet: Record<string, OutletPos>;
  /** Counter for cart ids, so reducers stay pure. */
  seq: number;
}

export const initialPosState: PosState = { byOutlet: {}, seq: 0 };

const emptyCart = (id: string): Cart => ({ id, lines: [], payment_method: 'CASH', idempotency_key: null });

/** The outlet's carts, made on first use. */
const ensure = (state: PosState, outletSlug: string): OutletPos => {
  let pos = state.byOutlet[outletSlug];
  if (!pos) {
    state.seq += 1;
    pos = { active: emptyCart(`cart-${state.seq}`), held: [] };
    state.byOutlet[outletSlug] = pos;
  }
  return pos;
};

const nextCart = (state: PosState) => {
  state.seq += 1;
  return emptyCart(`cart-${state.seq}`);
};

/** Any change to the cart makes the old idempotency key wrong, so it is dropped. */
const changed = (cart: Cart) => {
  cart.idempotency_key = null;
};

type ForOutlet = { outletSlug: string };

const posSlice = createSlice({
  name: 'pos',
  initialState: initialPosState,
  reducers: {
    /** One more of a product; a new line starts at 1. Never above the stock. */
    addLine(state, { payload }: PayloadAction<ForOutlet & { line: Omit<CartLine, 'quantity'> }>) {
      const { active } = ensure(state, payload.outletSlug);
      const existing = active.lines.find((line) => line.product_slug === payload.line.product_slug);
      if (existing) {
        existing.stock = payload.line.stock;
        existing.unit_price = payload.line.unit_price;
        existing.quantity = Math.min(existing.quantity + 1, existing.stock);
      } else if (payload.line.stock > 0) {
        active.lines.push({ ...payload.line, quantity: 1 });
      }
      changed(active);
    },
    /** Sets a quantity between 1 and the stock; zero or less removes the line. */
    setQuantity(state, { payload }: PayloadAction<ForOutlet & { product_slug: string; quantity: number }>) {
      const { active } = ensure(state, payload.outletSlug);
      const line = active.lines.find((item) => item.product_slug === payload.product_slug);
      if (!line) return;
      if (payload.quantity <= 0) {
        active.lines = active.lines.filter((item) => item !== line);
      } else {
        line.quantity = Math.min(Math.floor(payload.quantity), line.stock);
      }
      changed(active);
    },
    removeLine(state, { payload }: PayloadAction<ForOutlet & { product_slug: string }>) {
      const { active } = ensure(state, payload.outletSlug);
      active.lines = active.lines.filter((line) => line.product_slug !== payload.product_slug);
      changed(active);
    },
    setPayment(state, { payload }: PayloadAction<ForOutlet & { payment_method: PaymentMethod }>) {
      const { active } = ensure(state, payload.outletSlug);
      active.payment_method = payload.payment_method;
      changed(active);
    },
    /** Empties the active cart (the held carts are not touched). */
    clearCart(state, { payload }: PayloadAction<ForOutlet>) {
      const pos = ensure(state, payload.outletSlug);
      pos.active = nextCart(state);
    },
    /** Puts the active cart aside and starts a new one. Does nothing for an empty cart or when 5 are held. */
    holdCart(state, { payload }: PayloadAction<ForOutlet>) {
      const pos = ensure(state, payload.outletSlug);
      if (pos.active.lines.length === 0 || pos.held.length >= MAX_HELD) return;
      pos.held.push(pos.active);
      pos.active = nextCart(state);
    },
    /** Brings a held cart back. A non-empty active cart takes its place in the held list. */
    resumeCart(state, { payload }: PayloadAction<ForOutlet & { cartId: string }>) {
      const pos = ensure(state, payload.outletSlug);
      const index = pos.held.findIndex((cart) => cart.id === payload.cartId);
      if (index === -1) return;
      const resumed = pos.held[index]!;
      if (pos.active.lines.length > 0) pos.held[index] = pos.active;
      else pos.held.splice(index, 1);
      pos.active = resumed;
    },
    discardHeld(state, { payload }: PayloadAction<ForOutlet & { cartId: string }>) {
      const pos = ensure(state, payload.outletSlug);
      pos.held = pos.held.filter((cart) => cart.id !== payload.cartId);
    },
    /** Checkout starts: the cart gets its idempotency key unless it already has one (a retry). */
    beginCheckout: {
      reducer(state, { payload }: PayloadAction<ForOutlet & { key: string }>) {
        const { active } = ensure(state, payload.outletSlug);
        active.idempotency_key ??= payload.key;
      },
      prepare: (outletSlug: string) => ({ payload: { outletSlug, key: crypto.randomUUID() } }),
    },
    /** The sale went through: a fresh empty cart. */
    checkoutDone(state, { payload }: PayloadAction<ForOutlet>) {
      const pos = ensure(state, payload.outletSlug);
      pos.active = nextCart(state);
    },
    /** Updates the stock shown on cart lines after a refresh of the catalog, and trims quantities to fit. */
    syncStock(state, { payload }: PayloadAction<ForOutlet & { stock: Record<string, number> }>) {
      const { active } = ensure(state, payload.outletSlug);
      let touched = false;
      for (const line of active.lines) {
        const stock = payload.stock[line.product_slug];
        if (stock === undefined || stock === line.stock) continue;
        line.stock = stock;
        line.quantity = Math.min(line.quantity, Math.max(stock, 0));
        touched = true;
      }
      active.lines = active.lines.filter((line) => line.quantity > 0);
      if (touched) changed(active);
    },
    /** For tests and sign-out of a shared device if ever needed. */
    resetPos: () => initialPosState,
  },
});

export const {
  addLine,
  setQuantity,
  removeLine,
  setPayment,
  clearCart,
  holdCart,
  resumeCart,
  discardHeld,
  beginCheckout,
  checkoutDone,
  syncStock,
  resetPos,
} = posSlice.actions;
export default posSlice.reducer;

/** Total of a cart in cents (a preview; the server computes the real total). */
export const cartTotalCents = (cart: Cart) =>
  cart.lines.reduce((sum, line) => sum + toCents(line.unit_price) * line.quantity, 0);
export const cartTotal = (cart: Cart) => fromCents(cartTotalCents(cart));
export const cartUnits = (cart: Cart) => cart.lines.reduce((sum, line) => sum + line.quantity, 0);

const EMPTY_POS: OutletPos = { active: emptyCart('cart-0'), held: [] };

/** The outlet carts; a stable empty value before the first use, so selectors do not re-render. */
export const selectOutletPos = (state: { pos: PosState }, outletSlug: string): OutletPos =>
  state.pos.byOutlet[outletSlug] ?? EMPTY_POS;

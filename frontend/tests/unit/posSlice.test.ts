import { describe, expect, it } from 'vitest';
import posReducer, {
  MAX_HELD,
  addLine,
  beginCheckout,
  cartTotal,
  checkoutDone,
  clearCart,
  discardHeld,
  holdCart,
  initialPosState,
  removeLine,
  resumeCart,
  selectOutletPos,
  setPayment,
  setQuantity,
  syncStock,
  type PosState,
} from '@/store/posSlice';

const O = 'gulshan';
const tee = { product_slug: 'tee', sku: 'TEE', name: 'Tee', unit_price: '650.00', stock: 3 };
const cap = { product_slug: 'cap', sku: 'CAP', name: 'Cap', unit_price: '550.50', stock: 10 };

const run = (...actions: Parameters<typeof posReducer>[1][]) =>
  actions.reduce<PosState>((state, action) => posReducer(state, action), initialPosState);
const pos = (state: PosState) => selectOutletPos({ pos: state }, O);

describe('posSlice cart lines', () => {
  it('starts empty for an outlet that has not been used', () => {
    expect(pos(initialPosState).active.lines).toEqual([]);
    expect(pos(initialPosState).held).toEqual([]);
  });

  it('adds a line once and then counts up, never above the stock', () => {
    const state = run(
      addLine({ outletSlug: O, line: tee }),
      addLine({ outletSlug: O, line: tee }),
      addLine({ outletSlug: O, line: tee }),
      addLine({ outletSlug: O, line: tee })
    );
    expect(pos(state).active.lines).toHaveLength(1);
    expect(pos(state).active.lines[0]?.quantity).toBe(3);
  });

  it('does not add a product that is out of stock', () => {
    const state = run(addLine({ outletSlug: O, line: { ...tee, stock: 0 } }));
    expect(pos(state).active.lines).toEqual([]);
  });

  it('sets, clamps and removes quantities', () => {
    let state = run(addLine({ outletSlug: O, line: tee }));
    state = posReducer(state, setQuantity({ outletSlug: O, product_slug: 'tee', quantity: 2 }));
    expect(pos(state).active.lines[0]?.quantity).toBe(2);
    state = posReducer(state, setQuantity({ outletSlug: O, product_slug: 'tee', quantity: 99 }));
    expect(pos(state).active.lines[0]?.quantity).toBe(3);
    state = posReducer(state, setQuantity({ outletSlug: O, product_slug: 'tee', quantity: 0 }));
    expect(pos(state).active.lines).toEqual([]);
  });

  it('removes a line', () => {
    const state = run(
      addLine({ outletSlug: O, line: tee }),
      addLine({ outletSlug: O, line: cap }),
      removeLine({ outletSlug: O, product_slug: 'tee' })
    );
    expect(pos(state).active.lines.map((line) => line.product_slug)).toEqual(['cap']);
  });

  it('adds up the total exactly in cents', () => {
    const state = run(
      addLine({ outletSlug: O, line: tee }),
      addLine({ outletSlug: O, line: tee }),
      addLine({ outletSlug: O, line: cap })
    );
    expect(cartTotal(pos(state).active)).toBe('1850.50');
  });

  it('keeps each outlet separate', () => {
    const state = run(addLine({ outletSlug: 'gulshan', line: tee }), addLine({ outletSlug: 'dhanmondi', line: cap }));
    expect(state.byOutlet.gulshan?.active.lines[0]?.product_slug).toBe('tee');
    expect(state.byOutlet.dhanmondi?.active.lines[0]?.product_slug).toBe('cap');
  });
});

describe('posSlice holding carts', () => {
  it('holds a non-empty cart and starts a new one', () => {
    const state = run(addLine({ outletSlug: O, line: tee }), holdCart({ outletSlug: O }));
    expect(pos(state).held).toHaveLength(1);
    expect(pos(state).held[0]?.lines[0]?.product_slug).toBe('tee');
    expect(pos(state).active.lines).toEqual([]);
  });

  it('does not hold an empty cart', () => {
    const state = run(holdCart({ outletSlug: O }));
    expect(pos(state).held).toEqual([]);
  });

  it('blocks the sixth held cart', () => {
    let state = initialPosState;
    for (let i = 0; i < MAX_HELD; i += 1) {
      state = posReducer(state, addLine({ outletSlug: O, line: tee }));
      state = posReducer(state, holdCart({ outletSlug: O }));
    }
    expect(pos(state).held).toHaveLength(5);
    state = posReducer(state, addLine({ outletSlug: O, line: cap }));
    state = posReducer(state, holdCart({ outletSlug: O }));
    expect(pos(state).held).toHaveLength(5);
    expect(pos(state).active.lines[0]?.product_slug).toBe('cap'); // still being worked on
  });

  it('resumes into an empty till by taking the held cart out of the list', () => {
    let state = run(addLine({ outletSlug: O, line: tee }), holdCart({ outletSlug: O }));
    const id = pos(state).held[0]!.id;
    state = posReducer(state, resumeCart({ outletSlug: O, cartId: id }));
    expect(pos(state).held).toEqual([]);
    expect(pos(state).active.lines[0]?.product_slug).toBe('tee');
  });

  it('swaps a non-empty active cart into the held slot when resuming', () => {
    let state = run(
      addLine({ outletSlug: O, line: tee }),
      holdCart({ outletSlug: O }),
      addLine({ outletSlug: O, line: cap })
    );
    const id = pos(state).held[0]!.id;
    state = posReducer(state, resumeCart({ outletSlug: O, cartId: id }));
    expect(pos(state).active.lines[0]?.product_slug).toBe('tee');
    expect(pos(state).held).toHaveLength(1);
    expect(pos(state).held[0]?.lines[0]?.product_slug).toBe('cap');
  });

  it('ignores resuming a cart that is not there, and discards a held one', () => {
    let state = run(addLine({ outletSlug: O, line: tee }), holdCart({ outletSlug: O }));
    expect(posReducer(state, resumeCart({ outletSlug: O, cartId: 'nope' }))).toEqual(state);
    state = posReducer(state, discardHeld({ outletSlug: O, cartId: pos(state).held[0]!.id }));
    expect(pos(state).held).toEqual([]);
  });

  it('clears only the active cart', () => {
    const state = run(
      addLine({ outletSlug: O, line: tee }),
      holdCart({ outletSlug: O }),
      addLine({ outletSlug: O, line: cap }),
      clearCart({ outletSlug: O })
    );
    expect(pos(state).active.lines).toEqual([]);
    expect(pos(state).held).toHaveLength(1);
  });

  it('gives every cart its own id', () => {
    const state = run(
      addLine({ outletSlug: O, line: tee }),
      holdCart({ outletSlug: O }),
      addLine({ outletSlug: O, line: cap }),
      holdCart({ outletSlug: O })
    );
    const ids = [...pos(state).held.map((cart) => cart.id), pos(state).active.id];
    expect(new Set(ids).size).toBe(3);
  });
});

describe('posSlice idempotency key and payment', () => {
  it('creates a key at checkout and reuses it on a retry', () => {
    let state = run(addLine({ outletSlug: O, line: tee }), beginCheckout(O));
    const key = pos(state).active.idempotency_key;
    expect(key).toMatch(/^[0-9a-f-]{36}$/);
    state = posReducer(state, beginCheckout(O));
    expect(pos(state).active.idempotency_key).toBe(key);
  });

  it('clears the key on any change to the cart', () => {
    const base = run(addLine({ outletSlug: O, line: tee }), beginCheckout(O));
    const changes = [
      addLine({ outletSlug: O, line: cap }),
      setQuantity({ outletSlug: O, product_slug: 'tee', quantity: 2 }),
      removeLine({ outletSlug: O, product_slug: 'tee' }),
      setPayment({ outletSlug: O, payment_method: 'CARD' }),
    ];
    for (const change of changes) {
      expect(pos(posReducer(base, change)).active.idempotency_key).toBeNull();
    }
  });

  it('starts a fresh cart after a finished sale', () => {
    const state = run(addLine({ outletSlug: O, line: tee }), beginCheckout(O), checkoutDone({ outletSlug: O }));
    expect(pos(state).active.lines).toEqual([]);
    expect(pos(state).active.idempotency_key).toBeNull();
  });
});

describe('posSlice stock refresh', () => {
  it('lowers the stock of a line and trims its quantity, dropping a line that is sold out', () => {
    const state = run(
      addLine({ outletSlug: O, line: tee }),
      setQuantity({ outletSlug: O, product_slug: 'tee', quantity: 3 }),
      addLine({ outletSlug: O, line: cap }),
      syncStock({ outletSlug: O, stock: { tee: 1, cap: 0 } })
    );
    expect(pos(state).active.lines).toHaveLength(1);
    expect(pos(state).active.lines[0]).toMatchObject({ product_slug: 'tee', quantity: 1, stock: 1 });
  });

  it('leaves the key alone when nothing changed', () => {
    const state = run(
      addLine({ outletSlug: O, line: tee }),
      beginCheckout(O),
      syncStock({ outletSlug: O, stock: { tee: 3 } })
    );
    expect(pos(state).active.idempotency_key).not.toBeNull();
  });
});

import { describe, expect, it } from 'vitest';
import { adjustFormSchema, thresholdFormSchema, toChange } from '@/features/inventory/schemas';
import { initialInventoryState, inventoryReducer } from '@/pages/InventoryPage/inventory.reducer';
import type { StockItem } from '@/types/api';

const item = { product_slug: 'tee', name: 'Tee' } as StockItem;

describe('inventoryReducer', () => {
  it('starts with no dialog open, opens either one, and closes', () => {
    expect(initialInventoryState.dialog.kind).toBe('none');
    const adjust = inventoryReducer(initialInventoryState, { type: 'adjust', item });
    expect(adjust.dialog).toEqual({ kind: 'adjust', item });
    const threshold = inventoryReducer(adjust, { type: 'threshold', item });
    expect(threshold.dialog).toEqual({ kind: 'threshold', item });
    expect(inventoryReducer(threshold, { type: 'close' })).toEqual(initialInventoryState);
    expect(inventoryReducer(initialInventoryState, { type: 'close' })).toBe(initialInventoryState);
  });
});

describe('adjust form rules', () => {
  const parse = (input: unknown, inStock = 10) => adjustFormSchema(inStock).safeParse(input);

  it('turns add and remove into a signed change', () => {
    const add = parse({ mode: 'add', quantity: '5' });
    const remove = parse({ mode: 'remove', quantity: '4' });
    expect(add.success && toChange(add.data)).toBe(5);
    expect(remove.success && toChange(remove.data)).toBe(-4);
  });

  it('refuses nonsense and more removed than in stock, but not more added', () => {
    expect(parse({ mode: 'add', quantity: '' }).success).toBe(false);
    expect(parse({ mode: 'add', quantity: '-3' }).success).toBe(false);
    expect(parse({ mode: 'add', quantity: '2.5' }).success).toBe(false);
    expect(parse({ mode: 'add', quantity: '0' }).success).toBe(false);
    expect(parse({ mode: 'remove', quantity: '11' }).success).toBe(false);
    expect(parse({ mode: 'remove', quantity: '10' }).success).toBe(true);
    expect(parse({ mode: 'add', quantity: '99999' }).success).toBe(true);
    expect(parse({ mode: 'add', quantity: '100001' }).success).toBe(false);
  });
});

describe('low-stock level rules', () => {
  it('takes zero and whole numbers up to the limit only', () => {
    for (const ok of ['0', '5', '100000']) expect(thresholdFormSchema.safeParse({ threshold: ok }).success).toBe(true);
    for (const bad of ['', '-1', '1.5', 'abc', '100001']) {
      expect(thresholdFormSchema.safeParse({ threshold: bad }).success).toBe(false);
    }
  });
});

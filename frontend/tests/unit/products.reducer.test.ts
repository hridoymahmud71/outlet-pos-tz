import { describe, expect, it } from 'vitest';
import { initialProductsState, productsReducer } from '@/pages/ProductsPage/products.reducer';
import type { Product } from '@/types/api';

const product = { slug: 'basic-tee', name: 'Basic Tee', status: 'ACTIVE' } as Product;

describe('productsReducer', () => {
  it('starts with no dialog open', () => {
    expect(initialProductsState.dialog.kind).toBe('none');
  });

  it('opens the create, edit and status dialogs', () => {
    expect(productsReducer(initialProductsState, { type: 'create' }).dialog).toEqual({ kind: 'create' });
    expect(productsReducer(initialProductsState, { type: 'edit', product }).dialog).toEqual({ kind: 'edit', product });
    expect(productsReducer(initialProductsState, { type: 'status', product }).dialog).toEqual({
      kind: 'status',
      product,
    });
  });

  it('closes whatever is open', () => {
    const open = productsReducer(initialProductsState, { type: 'edit', product });
    expect(productsReducer(open, { type: 'close' })).toEqual(initialProductsState);
  });

  it('returns the same state when closing while already closed', () => {
    expect(productsReducer(initialProductsState, { type: 'close' })).toBe(initialProductsState);
  });
});

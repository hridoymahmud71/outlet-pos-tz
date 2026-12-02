import type { Product } from '@/types/api';

/** Which dialog, if any, is open on the products page. */
export type ProductsDialog =
  | { kind: 'none' }
  | { kind: 'create' }
  | { kind: 'edit'; product: Product }
  | { kind: 'status'; product: Product };

export interface ProductsState {
  dialog: ProductsDialog;
}

export type ProductsAction =
  | { type: 'create' }
  | { type: 'edit'; product: Product }
  | { type: 'status'; product: Product }
  | { type: 'close' };

export const initialProductsState: ProductsState = { dialog: { kind: 'none' } };

export function productsReducer(state: ProductsState, action: ProductsAction): ProductsState {
  switch (action.type) {
    case 'create':
      return { dialog: { kind: 'create' } };
    case 'edit':
      return { dialog: { kind: 'edit', product: action.product } };
    case 'status':
      return { dialog: { kind: 'status', product: action.product } };
    case 'close':
      return state.dialog.kind === 'none' ? state : initialProductsState;
  }
}

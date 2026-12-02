/** Which dialog, if any, is open on the product detail page. */
export type ProductDetailDialog = { kind: 'none' } | { kind: 'edit' } | { kind: 'status' };

export interface ProductDetailState {
  dialog: ProductDetailDialog;
}

export type ProductDetailAction = { type: 'edit' } | { type: 'status' } | { type: 'close' };

export const initialProductDetailState: ProductDetailState = { dialog: { kind: 'none' } };

export function productDetailReducer(state: ProductDetailState, action: ProductDetailAction): ProductDetailState {
  switch (action.type) {
    case 'edit':
      return { dialog: { kind: 'edit' } };
    case 'status':
      return { dialog: { kind: 'status' } };
    case 'close':
      return state.dialog.kind === 'none' ? state : initialProductDetailState;
  }
}

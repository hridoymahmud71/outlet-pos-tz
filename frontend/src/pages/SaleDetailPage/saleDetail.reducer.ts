/** Which dialog, if any, is open on the receipt page. */
export type SaleDetailDialog = { kind: 'none' } | { kind: 'void' };

export interface SaleDetailState {
  dialog: SaleDetailDialog;
}

export type SaleDetailAction = { type: 'void' } | { type: 'close' };

export const initialSaleDetailState: SaleDetailState = { dialog: { kind: 'none' } };

export function saleDetailReducer(state: SaleDetailState, action: SaleDetailAction): SaleDetailState {
  switch (action.type) {
    case 'void':
      return { dialog: { kind: 'void' } };
    case 'close':
      return state.dialog.kind === 'none' ? state : initialSaleDetailState;
  }
}

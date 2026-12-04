import type { Sale } from '@/types/api';

/** What the cashier is being asked to confirm, if anything. */
export type PosConfirm =
  | { kind: 'none' }
  | { kind: 'clear' }
  | { kind: 'discard'; cartId: string; label: string };

/** The till's own UI state: the held-carts drawer, the receipt and any question. The carts are in the store. */
export interface PosUiState {
  heldOpen: boolean;
  receipt: Sale | null;
  confirm: PosConfirm;
}

export type PosAction =
  | { type: 'showHeld' }
  | { type: 'hideHeld' }
  | { type: 'showReceipt'; sale: Sale }
  | { type: 'closeReceipt' }
  | { type: 'askClear' }
  | { type: 'askDiscard'; cartId: string; label: string }
  | { type: 'closeConfirm' };

export const initialPosUiState: PosUiState = { heldOpen: false, receipt: null, confirm: { kind: 'none' } };

export function posUiReducer(state: PosUiState, action: PosAction): PosUiState {
  switch (action.type) {
    case 'showHeld':
      return { ...state, heldOpen: true };
    case 'hideHeld':
      return { ...state, heldOpen: false };
    case 'showReceipt':
      return { ...state, receipt: action.sale };
    case 'closeReceipt':
      return { ...state, receipt: null };
    case 'askClear':
      return { ...state, confirm: { kind: 'clear' } };
    case 'askDiscard':
      return { ...state, confirm: { kind: 'discard', cartId: action.cartId, label: action.label } };
    case 'closeConfirm':
      return state.confirm.kind === 'none' ? state : { ...state, confirm: { kind: 'none' } };
  }
}

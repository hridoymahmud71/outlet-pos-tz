import type { StockItem } from '@/types/api';

/** Which dialog, if any, is open on the inventory page. */
export type InventoryDialog =
  | { kind: 'none' }
  | { kind: 'adjust'; item: StockItem }
  | { kind: 'threshold'; item: StockItem };

export interface InventoryState {
  dialog: InventoryDialog;
}

export type InventoryAction =
  | { type: 'adjust'; item: StockItem }
  | { type: 'threshold'; item: StockItem }
  | { type: 'close' };

export const initialInventoryState: InventoryState = { dialog: { kind: 'none' } };

export function inventoryReducer(state: InventoryState, action: InventoryAction): InventoryState {
  switch (action.type) {
    case 'adjust':
      return { dialog: { kind: 'adjust', item: action.item } };
    case 'threshold':
      return { dialog: { kind: 'threshold', item: action.item } };
    case 'close':
      return state.dialog.kind === 'none' ? state : initialInventoryState;
  }
}

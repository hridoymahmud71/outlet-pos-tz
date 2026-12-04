import { createContext, useContext } from 'react';
import type { InventoryFilters } from '@/features/inventory/schemas';
import type { StockItem } from '@/types/api';
import type { InventoryDialog } from './inventory.reducer';

/** Everything the children of the inventory page share. Read it with useInventoryPage(). */
export interface InventoryPageContextValue {
  outletSlug: string;
  /** The list filters; they live in the address bar. */
  filters: InventoryFilters;
  setFilters: (patch: Partial<InventoryFilters>) => void;
  setPage: (page: number) => void;

  dialog: InventoryDialog;
  openAdjust: (item: StockItem) => void;
  openThreshold: (item: StockItem) => void;
  closeDialog: () => void;
}

export const InventoryPageContext = createContext<InventoryPageContextValue | null>(null);

export function useInventoryPage(): InventoryPageContextValue {
  const value = useContext(InventoryPageContext);
  if (!value) throw new Error('useInventoryPage must be used inside <InventoryProvider>');
  return value;
}

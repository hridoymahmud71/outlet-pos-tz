import { createContext, useContext } from 'react';
import type { PosFilters } from '@/features/pos/schemas';
import type { Sale } from '@/types/api';
import type { PosConfirm } from './pos.reducer';

/** Everything the children of the till page share. Read it with usePosPage(). */
export interface PosPageContextValue {
  outletSlug: string;
  /** Search and category; they live in the address bar. */
  filters: PosFilters;
  setFilters: (patch: Partial<PosFilters>) => void;

  heldOpen: boolean;
  showHeld: () => void;
  hideHeld: () => void;

  receipt: Sale | null;
  showReceipt: (sale: Sale) => void;
  closeReceipt: () => void;

  confirm: PosConfirm;
  askClear: () => void;
  askDiscard: (cartId: string, label: string) => void;
  closeConfirm: () => void;
}

export const PosPageContext = createContext<PosPageContextValue | null>(null);

export function usePosPage(): PosPageContextValue {
  const value = useContext(PosPageContext);
  if (!value) throw new Error('usePosPage must be used inside <PosProvider>');
  return value;
}

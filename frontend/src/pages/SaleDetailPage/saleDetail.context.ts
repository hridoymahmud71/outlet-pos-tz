import { createContext, useContext } from 'react';
import type { SaleDetailDialog } from './saleDetail.reducer';

/** Everything the children of the receipt page share. Read it with useSaleDetailPage(). */
export interface SaleDetailContextValue {
  outletSlug: string;
  /** From the address; not a whole number when someone typed nonsense. */
  receiptNo: number;
  dialog: SaleDetailDialog;
  openVoid: () => void;
  closeDialog: () => void;
}

export const SaleDetailContext = createContext<SaleDetailContextValue | null>(null);

export function useSaleDetailPage(): SaleDetailContextValue {
  const value = useContext(SaleDetailContext);
  if (!value) throw new Error('useSaleDetailPage must be used inside <SaleDetailProvider>');
  return value;
}

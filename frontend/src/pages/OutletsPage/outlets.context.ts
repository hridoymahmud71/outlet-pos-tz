import { createContext, useContext } from 'react';
import type { Outlet } from '@/types/api';
import type { OutletFilters } from '@/features/outlets/schemas';
import type { OutletsDialog } from './outlets.reducer';

/** Everything the children of the outlets page share. Read it with useOutletsPage(). */
export interface OutletsPageContextValue {
  /** The list filters; they live in the address bar. */
  filters: OutletFilters;
  setFilters: (patch: Partial<OutletFilters>) => void;
  setPage: (page: number) => void;

  dialog: OutletsDialog;
  openCreate: () => void;
  openRename: (outlet: Outlet) => void;
  openStatus: (outlet: Outlet) => void;
  closeDialog: () => void;
}

export const OutletsPageContext = createContext<OutletsPageContextValue | null>(null);

export function useOutletsPage(): OutletsPageContextValue {
  const value = useContext(OutletsPageContext);
  if (!value) throw new Error('useOutletsPage must be used inside <OutletsProvider>');
  return value;
}

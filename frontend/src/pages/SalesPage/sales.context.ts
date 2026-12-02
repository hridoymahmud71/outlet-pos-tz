import { createContext, useContext } from 'react';
import type { SaleFilters } from '@/features/sales/schemas';

/** Everything the children of the sales page share. Read it with useSalesPage(). */
export interface SalesPageContextValue {
  outletSlug: string;
  /** The list filters; they live in the address bar. */
  filters: SaleFilters;
  setFilters: (patch: Partial<SaleFilters>) => void;
  setPage: (page: number) => void;
}

export const SalesPageContext = createContext<SalesPageContextValue | null>(null);

export function useSalesPage(): SalesPageContextValue {
  const value = useContext(SalesPageContext);
  if (!value) throw new Error('useSalesPage must be used inside <SalesProvider>');
  return value;
}

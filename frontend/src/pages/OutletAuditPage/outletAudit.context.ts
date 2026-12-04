import { createContext, useContext } from 'react';
import type { AuditFilters } from '@/features/audit/schemas';
import type { Scope } from '@/lib/scope';

/** Everything the children of an outlet's audit page share. Read it with useOutletAuditPage(). */
export interface OutletAuditPageContextValue {
  outletSlug: string;
  /** This outlet, as the scope the audit feature takes. */
  scope: Scope;
  /** The list filters; they live in the address bar. */
  filters: AuditFilters;
  setFilters: (patch: Partial<AuditFilters>) => void;
  setPage: (page: number) => void;
}

export const OutletAuditPageContext = createContext<OutletAuditPageContextValue | null>(null);

export function useOutletAuditPage(): OutletAuditPageContextValue {
  const value = useContext(OutletAuditPageContext);
  if (!value) throw new Error('useOutletAuditPage must be used inside <OutletAuditProvider>');
  return value;
}

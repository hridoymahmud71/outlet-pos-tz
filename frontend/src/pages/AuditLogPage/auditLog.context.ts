import { createContext, useContext } from 'react';
import type { AuditFilters } from '@/features/audit/schemas';

/** Everything the children of the audit log page share. Read it with useAuditLogPage(). */
export interface AuditLogPageContextValue {
  /** The list filters; they live in the address bar. */
  filters: AuditFilters;
  setFilters: (patch: Partial<AuditFilters>) => void;
  setPage: (page: number) => void;
}

export const AuditLogPageContext = createContext<AuditLogPageContextValue | null>(null);

export function useAuditLogPage(): AuditLogPageContextValue {
  const value = useContext(AuditLogPageContext);
  if (!value) throw new Error('useAuditLogPage must be used inside <AuditLogProvider>');
  return value;
}

import { useCallback, useMemo, type ReactNode } from 'react';
import { getRouteApi } from '@tanstack/react-router';
import { AuditLogPageContext, type AuditLogPageContextValue } from './auditLog.context';

const route = getRouteApi('/_authed/hq/audit/');

/** Owns the page state. It is read-only, so the only state is the filters, and those live in the URL. */
export function AuditLogProvider({ children }: { children: ReactNode }) {
  const filters = route.useSearch();
  const navigate = route.useNavigate();

  // A new filter always goes back to page 1; paging keeps the filters.
  const setFilters = useCallback<AuditLogPageContextValue['setFilters']>(
    (patch) => void navigate({ search: (prev) => ({ ...prev, page: undefined, ...patch }), replace: true }),
    [navigate]
  );
  const setPage = useCallback<AuditLogPageContextValue['setPage']>(
    (page) => void navigate({ search: (prev) => ({ ...prev, page }) }),
    [navigate]
  );

  const value = useMemo<AuditLogPageContextValue>(() => ({ filters, setFilters, setPage }), [filters, setFilters, setPage]);
  return <AuditLogPageContext.Provider value={value}>{children}</AuditLogPageContext.Provider>;
}

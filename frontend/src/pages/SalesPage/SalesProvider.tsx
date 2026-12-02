import { useCallback, useMemo, type ReactNode } from 'react';
import { getRouteApi } from '@tanstack/react-router';
import { SalesPageContext, type SalesPageContextValue } from './sales.context';

const route = getRouteApi('/_authed/outlet/$outletSlug/sales/');

/** Owns the page state. The list is read-only, so the only state is the filters, and those live in the URL. */
export function SalesProvider({ children }: { children: ReactNode }) {
  const { outletSlug } = route.useParams();
  const filters = route.useSearch();
  const navigate = route.useNavigate();

  // A new filter always goes back to page 1; paging keeps the filters.
  const setFilters = useCallback<SalesPageContextValue['setFilters']>(
    (patch) => void navigate({ search: (prev) => ({ ...prev, page: undefined, ...patch }), replace: true }),
    [navigate]
  );
  const setPage = useCallback<SalesPageContextValue['setPage']>(
    (page) => void navigate({ search: (prev) => ({ ...prev, page }) }),
    [navigate]
  );

  const value = useMemo<SalesPageContextValue>(
    () => ({ outletSlug, filters, setFilters, setPage }),
    [outletSlug, filters, setFilters, setPage]
  );
  return <SalesPageContext.Provider value={value}>{children}</SalesPageContext.Provider>;
}

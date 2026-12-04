import { useCallback, useMemo, type ReactNode } from 'react';
import { getRouteApi } from '@tanstack/react-router';
import { outletAuditSearchSchema } from '@/features/audit/schemas';
import { outletScope } from '@/lib/scope';
import { OutletAuditPageContext, type OutletAuditPageContextValue } from './outletAudit.context';

const route = getRouteApi('/_authed/outlet/$outletSlug/audit/');

/** Owns the page state. It is read-only, so the only state is which outlet and the filters, and those live in the URL. */
export function OutletAuditProvider({ children }: { children: ReactNode }) {
  const { outletSlug } = route.useParams();
  // The router also hands over address-bar keys the schema would drop (an outlet or head-office filter, say),
  // so the schema is applied again: this page only ever reads, sends and keeps the filters it supports.
  const raw = route.useSearch();
  const filters = useMemo(() => outletAuditSearchSchema.parse(raw), [raw]);
  const navigate = route.useNavigate();

  // A new filter always goes back to page 1; paging keeps the filters.
  const setFilters = useCallback<OutletAuditPageContextValue['setFilters']>(
    (patch) =>
      void navigate({
        search: (prev) => ({ ...outletAuditSearchSchema.parse(prev), page: undefined, ...patch }),
        replace: true,
      }),
    [navigate]
  );
  const setPage = useCallback<OutletAuditPageContextValue['setPage']>(
    (page) => void navigate({ search: (prev) => ({ ...outletAuditSearchSchema.parse(prev), page }) }),
    [navigate]
  );

  const value = useMemo<OutletAuditPageContextValue>(
    () => ({ outletSlug, scope: outletScope(outletSlug), filters, setFilters, setPage }),
    [outletSlug, filters, setFilters, setPage]
  );
  return <OutletAuditPageContext.Provider value={value}>{children}</OutletAuditPageContext.Provider>;
}

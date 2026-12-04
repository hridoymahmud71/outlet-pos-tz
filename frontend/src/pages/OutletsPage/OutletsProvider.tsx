import { useCallback, useMemo, useReducer, type ReactNode } from 'react';
import { getRouteApi } from '@tanstack/react-router';
import { initialOutletsState, outletsReducer } from './outlets.reducer';
import { OutletsPageContext, type OutletsPageContextValue } from './outlets.context';

const route = getRouteApi('/_authed/hq/outlets/');

/** Owns the page state: filters (in the URL) and which dialog is open (a reducer). */
export function OutletsProvider({ children }: { children: ReactNode }) {
  const filters = route.useSearch();
  const navigate = route.useNavigate();
  const [state, dispatch] = useReducer(outletsReducer, initialOutletsState);

  // A new filter always goes back to page 1; paging keeps the filters.
  const setFilters = useCallback<OutletsPageContextValue['setFilters']>(
    (patch) => void navigate({ search: (prev) => ({ ...prev, page: undefined, ...patch }), replace: true }),
    [navigate]
  );
  const setPage = useCallback<OutletsPageContextValue['setPage']>(
    (page) => void navigate({ search: (prev) => ({ ...prev, page }) }),
    [navigate]
  );

  const value = useMemo<OutletsPageContextValue>(
    () => ({
      filters,
      setFilters,
      setPage,
      dialog: state.dialog,
      openCreate: () => dispatch({ type: 'create' }),
      openRename: (outlet) => dispatch({ type: 'rename', outlet }),
      openStatus: (outlet) => dispatch({ type: 'status', outlet }),
      closeDialog: () => dispatch({ type: 'close' }),
    }),
    [filters, setFilters, setPage, state.dialog]
  );

  return <OutletsPageContext.Provider value={value}>{children}</OutletsPageContext.Provider>;
}

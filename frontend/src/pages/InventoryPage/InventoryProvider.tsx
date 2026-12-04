import { useCallback, useMemo, useReducer, type ReactNode } from 'react';
import { getRouteApi } from '@tanstack/react-router';
import { initialInventoryState, inventoryReducer } from './inventory.reducer';
import { InventoryPageContext, type InventoryPageContextValue } from './inventory.context';

const route = getRouteApi('/_authed/outlet/$outletSlug/inventory/');

/** Owns the page state: filters (in the URL) and which dialog is open (a reducer). */
export function InventoryProvider({ children }: { children: ReactNode }) {
  const { outletSlug } = route.useParams();
  const filters = route.useSearch();
  const navigate = route.useNavigate();
  const [state, dispatch] = useReducer(inventoryReducer, initialInventoryState);

  // A new filter always goes back to page 1; paging keeps the filters.
  const setFilters = useCallback<InventoryPageContextValue['setFilters']>(
    (patch) => void navigate({ search: (prev) => ({ ...prev, page: undefined, ...patch }), replace: true }),
    [navigate]
  );
  const setPage = useCallback<InventoryPageContextValue['setPage']>(
    (page) => void navigate({ search: (prev) => ({ ...prev, page }) }),
    [navigate]
  );

  const value = useMemo<InventoryPageContextValue>(
    () => ({
      outletSlug,
      filters,
      setFilters,
      setPage,
      dialog: state.dialog,
      openAdjust: (item) => dispatch({ type: 'adjust', item }),
      openThreshold: (item) => dispatch({ type: 'threshold', item }),
      closeDialog: () => dispatch({ type: 'close' }),
    }),
    [outletSlug, filters, setFilters, setPage, state.dialog]
  );

  return <InventoryPageContext.Provider value={value}>{children}</InventoryPageContext.Provider>;
}

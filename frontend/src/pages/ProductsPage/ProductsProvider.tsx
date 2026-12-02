import { useCallback, useMemo, useReducer, type ReactNode } from 'react';
import { getRouteApi } from '@tanstack/react-router';
import { initialProductsState, productsReducer } from './products.reducer';
import { ProductsPageContext, type ProductsPageContextValue } from './products.context';

const route = getRouteApi('/_authed/hq/products/');

/** Owns the page state: filters (in the URL) and which dialog is open (a reducer). */
export function ProductsProvider({ children }: { children: ReactNode }) {
  const filters = route.useSearch();
  const navigate = route.useNavigate();
  const [state, dispatch] = useReducer(productsReducer, initialProductsState);

  // A new filter always goes back to page 1; paging keeps the filters.
  const setFilters = useCallback<ProductsPageContextValue['setFilters']>(
    (patch) => void navigate({ search: (prev) => ({ ...prev, page: undefined, ...patch }), replace: true }),
    [navigate]
  );
  const setPage = useCallback<ProductsPageContextValue['setPage']>(
    (page) => void navigate({ search: (prev) => ({ ...prev, page }) }),
    [navigate]
  );

  const value = useMemo<ProductsPageContextValue>(
    () => ({
      filters,
      setFilters,
      setPage,
      dialog: state.dialog,
      openCreate: () => dispatch({ type: 'create' }),
      openEdit: (product) => dispatch({ type: 'edit', product }),
      openStatus: (product) => dispatch({ type: 'status', product }),
      closeDialog: () => dispatch({ type: 'close' }),
    }),
    [filters, setFilters, setPage, state.dialog]
  );

  return <ProductsPageContext.Provider value={value}>{children}</ProductsPageContext.Provider>;
}

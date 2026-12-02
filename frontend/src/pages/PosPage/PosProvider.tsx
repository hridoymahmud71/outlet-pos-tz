import { useCallback, useMemo, useReducer, type ReactNode } from 'react';
import { getRouteApi } from '@tanstack/react-router';
import { initialPosUiState, posUiReducer } from './pos.reducer';
import { PosPageContext, type PosPageContextValue } from './pos.context';

const route = getRouteApi('/_authed/outlet/$outletSlug/pos/');

/** Owns the page state: the filters (in the URL) and the drawer, receipt and questions (a reducer). */
export function PosProvider({ children }: { children: ReactNode }) {
  const { outletSlug } = route.useParams();
  const filters = route.useSearch();
  const navigate = route.useNavigate();
  const [state, dispatch] = useReducer(posUiReducer, initialPosUiState);

  const setFilters = useCallback<PosPageContextValue['setFilters']>(
    (patch) => void navigate({ search: (prev) => ({ ...prev, ...patch }), replace: true }),
    [navigate]
  );

  const value = useMemo<PosPageContextValue>(
    () => ({
      outletSlug,
      filters,
      setFilters,
      heldOpen: state.heldOpen,
      showHeld: () => dispatch({ type: 'showHeld' }),
      hideHeld: () => dispatch({ type: 'hideHeld' }),
      receipt: state.receipt,
      showReceipt: (sale) => dispatch({ type: 'showReceipt', sale }),
      closeReceipt: () => dispatch({ type: 'closeReceipt' }),
      confirm: state.confirm,
      askClear: () => dispatch({ type: 'askClear' }),
      askDiscard: (cartId, label) => dispatch({ type: 'askDiscard', cartId, label }),
      closeConfirm: () => dispatch({ type: 'closeConfirm' }),
    }),
    [outletSlug, filters, setFilters, state]
  );

  return <PosPageContext.Provider value={value}>{children}</PosPageContext.Provider>;
}

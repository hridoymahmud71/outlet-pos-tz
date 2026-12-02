import { useCallback, useMemo, useReducer, type ReactNode } from 'react';
import { getRouteApi } from '@tanstack/react-router';
import { initialOutletDetailState, outletDetailReducer } from './outletDetail.reducer';
import { OutletDetailContext, type OutletDetailContextValue } from './outletDetail.context';

const route = getRouteApi('/_authed/hq/outlets/$outletSlug/');

/** Owns the page state: which outlet and tab (from the URL) and which dialog is open (a reducer). */
export function OutletDetailProvider({ children }: { children: ReactNode }) {
  const { outletSlug } = route.useParams();
  const { tab = 'overview' } = route.useSearch();
  const navigate = route.useNavigate();
  const [state, dispatch] = useReducer(outletDetailReducer, initialOutletDetailState);

  const setTab = useCallback<OutletDetailContextValue['setTab']>(
    (next) => void navigate({ search: { tab: next }, replace: true }),
    [navigate]
  );

  const value = useMemo<OutletDetailContextValue>(
    () => ({
      outletSlug,
      tab,
      setTab,
      dialog: state.dialog,
      openRename: () => dispatch({ type: 'rename' }),
      openStatus: () => dispatch({ type: 'status' }),
      openAppoint: () => dispatch({ type: 'appoint' }),
      openRemove: (manager) => dispatch({ type: 'remove', manager }),
      openAssign: () => dispatch({ type: 'assign' }),
      openEditAssignment: (assignment) => dispatch({ type: 'editAssignment', assignment }),
      closeDialog: () => dispatch({ type: 'close' }),
    }),
    [outletSlug, tab, setTab, state.dialog]
  );

  return <OutletDetailContext.Provider value={value}>{children}</OutletDetailContext.Provider>;
}

import { useMemo, useReducer, type ReactNode } from 'react';
import { getRouteApi } from '@tanstack/react-router';
import { outletScope } from '@/lib/scope';
import { initialRolesState, rolesReducer } from '@/pages/RolesPage/roles.reducer';
import { OutletRolesPageContext, type OutletRolesPageContextValue } from './outletRoles.context';

const route = getRouteApi('/_authed/outlet/$outletSlug/roles/');

/** Owns the page state: which outlet and which dialog is open. The dialogs are head office's, so is the reducer. */
export function OutletRolesProvider({ children }: { children: ReactNode }) {
  const { outletSlug } = route.useParams();
  const [state, dispatch] = useReducer(rolesReducer, initialRolesState);

  const value = useMemo<OutletRolesPageContextValue>(
    () => ({
      outletSlug,
      scope: outletScope(outletSlug),
      dialog: state.dialog,
      openCreate: () => dispatch({ type: 'create' }),
      openRole: (role) => dispatch({ type: 'open', role }),
      openDelete: (role) => dispatch({ type: 'delete', role }),
      closeDialog: () => dispatch({ type: 'close' }),
    }),
    [outletSlug, state.dialog]
  );

  return <OutletRolesPageContext.Provider value={value}>{children}</OutletRolesPageContext.Provider>;
}

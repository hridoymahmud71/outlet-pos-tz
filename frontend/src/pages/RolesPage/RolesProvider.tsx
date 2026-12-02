import { useMemo, useReducer, type ReactNode } from 'react';
import { initialRolesState, rolesReducer } from './roles.reducer';
import { RolesPageContext, type RolesPageContextValue } from './roles.context';

/** Owns the page state: which dialog is open (a reducer). The role list has no filters or paging. */
export function RolesProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(rolesReducer, initialRolesState);

  const value = useMemo<RolesPageContextValue>(
    () => ({
      dialog: state.dialog,
      openCreate: () => dispatch({ type: 'create' }),
      openRole: (role) => dispatch({ type: 'open', role }),
      openDelete: (role) => dispatch({ type: 'delete', role }),
      closeDialog: () => dispatch({ type: 'close' }),
    }),
    [state.dialog]
  );

  return <RolesPageContext.Provider value={value}>{children}</RolesPageContext.Provider>;
}

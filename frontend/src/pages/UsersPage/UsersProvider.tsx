import { useCallback, useMemo, useReducer, type ReactNode } from 'react';
import { getRouteApi } from '@tanstack/react-router';
import { initialUsersState, usersReducer } from './users.reducer';
import { UsersPageContext, type UsersPageContextValue } from './users.context';

const route = getRouteApi('/_authed/hq/users/');

/** Owns the page state: filters (in the URL) and which dialog is open (a reducer). */
export function UsersProvider({ children }: { children: ReactNode }) {
  const filters = route.useSearch();
  const navigate = route.useNavigate();
  const [state, dispatch] = useReducer(usersReducer, initialUsersState);

  // A new filter always goes back to page 1; paging keeps the filters.
  const setFilters = useCallback<UsersPageContextValue['setFilters']>(
    (patch) => void navigate({ search: (prev) => ({ ...prev, page: undefined, ...patch }), replace: true }),
    [navigate]
  );
  const setPage = useCallback<UsersPageContextValue['setPage']>(
    (page) => void navigate({ search: (prev) => ({ ...prev, page }) }),
    [navigate]
  );

  const value = useMemo<UsersPageContextValue>(
    () => ({
      filters,
      setFilters,
      setPage,
      dialog: state.dialog,
      openCreate: () => dispatch({ type: 'create' }),
      openEdit: (user) => dispatch({ type: 'edit', user }),
      openRoles: (user) => dispatch({ type: 'roles', user }),
      closeDialog: () => dispatch({ type: 'close' }),
    }),
    [filters, setFilters, setPage, state.dialog]
  );

  return <UsersPageContext.Provider value={value}>{children}</UsersPageContext.Provider>;
}

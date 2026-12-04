import { useCallback, useMemo, useReducer, type ReactNode } from 'react';
import { getRouteApi } from '@tanstack/react-router';
import { outletScope } from '@/lib/scope';
import { initialUsersState, usersReducer } from '@/pages/UsersPage/users.reducer';
import { StaffPageContext, type StaffPageContextValue } from './staff.context';

const route = getRouteApi('/_authed/outlet/$outletSlug/staff/');

/**
 * Owns the page state: which outlet, the filters (in the URL) and which dialog is open. The dialogs are
 * the same as head office's Users page, so the same reducer drives them.
 */
export function StaffProvider({ children }: { children: ReactNode }) {
  const { outletSlug } = route.useParams();
  const filters = route.useSearch();
  const navigate = route.useNavigate();
  const [state, dispatch] = useReducer(usersReducer, initialUsersState);

  // A new filter always goes back to page 1; paging keeps the filters.
  const setFilters = useCallback<StaffPageContextValue['setFilters']>(
    (patch) => void navigate({ search: (prev) => ({ ...prev, page: undefined, ...patch }), replace: true }),
    [navigate]
  );
  const setPage = useCallback<StaffPageContextValue['setPage']>(
    (page) => void navigate({ search: (prev) => ({ ...prev, page }) }),
    [navigate]
  );

  const value = useMemo<StaffPageContextValue>(
    () => ({
      outletSlug,
      scope: outletScope(outletSlug),
      filters,
      setFilters,
      setPage,
      dialog: state.dialog,
      openCreate: () => dispatch({ type: 'create' }),
      openEdit: (user) => dispatch({ type: 'edit', user }),
      openRoles: (user) => dispatch({ type: 'roles', user }),
      closeDialog: () => dispatch({ type: 'close' }),
    }),
    [outletSlug, filters, setFilters, setPage, state.dialog]
  );

  return <StaffPageContext.Provider value={value}>{children}</StaffPageContext.Provider>;
}

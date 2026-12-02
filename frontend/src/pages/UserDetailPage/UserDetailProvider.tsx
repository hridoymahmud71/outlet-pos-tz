import { useMemo, useReducer, type ReactNode } from 'react';
import { getRouteApi } from '@tanstack/react-router';
import { initialUserDetailState, userDetailReducer } from './userDetail.reducer';
import { UserDetailContext, type UserDetailContextValue } from './userDetail.context';

const route = getRouteApi('/_authed/hq/users/$username/');

/** Owns the page state: which user (from the URL) and which dialog is open (a reducer). */
export function UserDetailProvider({ children }: { children: ReactNode }) {
  const { username } = route.useParams();
  const [state, dispatch] = useReducer(userDetailReducer, initialUserDetailState);

  const value = useMemo<UserDetailContextValue>(
    () => ({
      username,
      dialog: state.dialog,
      openEdit: () => dispatch({ type: 'edit' }),
      openRoles: () => dispatch({ type: 'roles' }),
      closeDialog: () => dispatch({ type: 'close' }),
    }),
    [username, state.dialog]
  );

  return <UserDetailContext.Provider value={value}>{children}</UserDetailContext.Provider>;
}

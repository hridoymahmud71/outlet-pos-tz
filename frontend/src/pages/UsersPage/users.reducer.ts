import type { StaffUser } from '@/types/api';

/** Which dialog, if any, is open on the users page. */
export type UsersDialog =
  | { kind: 'none' }
  | { kind: 'create' }
  | { kind: 'edit'; user: StaffUser }
  | { kind: 'roles'; user: StaffUser };

export interface UsersState {
  dialog: UsersDialog;
}

export type UsersAction =
  | { type: 'create' }
  | { type: 'edit'; user: StaffUser }
  | { type: 'roles'; user: StaffUser }
  | { type: 'close' };

export const initialUsersState: UsersState = { dialog: { kind: 'none' } };

export function usersReducer(state: UsersState, action: UsersAction): UsersState {
  switch (action.type) {
    case 'create':
      return { dialog: { kind: 'create' } };
    case 'edit':
      return { dialog: { kind: 'edit', user: action.user } };
    case 'roles':
      return { dialog: { kind: 'roles', user: action.user } };
    case 'close':
      return state.dialog.kind === 'none' ? state : initialUsersState;
  }
}

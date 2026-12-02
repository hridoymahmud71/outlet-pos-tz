/** Which dialog, if any, is open on the user detail page. */
export type UserDetailDialog = { kind: 'none' } | { kind: 'edit' } | { kind: 'roles' };

export interface UserDetailState {
  dialog: UserDetailDialog;
}

export type UserDetailAction = { type: 'edit' } | { type: 'roles' } | { type: 'close' };

export const initialUserDetailState: UserDetailState = { dialog: { kind: 'none' } };

export function userDetailReducer(state: UserDetailState, action: UserDetailAction): UserDetailState {
  switch (action.type) {
    case 'edit':
      return { dialog: { kind: 'edit' } };
    case 'roles':
      return { dialog: { kind: 'roles' } };
    case 'close':
      return state.dialog.kind === 'none' ? state : initialUserDetailState;
  }
}

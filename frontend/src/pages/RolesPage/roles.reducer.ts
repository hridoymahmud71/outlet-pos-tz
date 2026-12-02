import type { Role } from '@/types/api';

/** Which dialog, if any, is open on the roles page. */
export type RolesDialog =
  | { kind: 'none' }
  | { kind: 'create' }
  | { kind: 'open'; role: Role }
  | { kind: 'delete'; role: Role };

export interface RolesState {
  dialog: RolesDialog;
}

export type RolesAction =
  | { type: 'create' }
  | { type: 'open'; role: Role }
  | { type: 'delete'; role: Role }
  | { type: 'close' };

export const initialRolesState: RolesState = { dialog: { kind: 'none' } };

export function rolesReducer(state: RolesState, action: RolesAction): RolesState {
  switch (action.type) {
    case 'create':
      return { dialog: { kind: 'create' } };
    case 'open':
      return { dialog: { kind: 'open', role: action.role } };
    case 'delete':
      return { dialog: { kind: 'delete', role: action.role } };
    case 'close':
      return state.dialog.kind === 'none' ? state : initialRolesState;
  }
}

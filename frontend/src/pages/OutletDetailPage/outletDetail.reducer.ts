import type { OutletAssignment, StaffUser } from '@/types/api';

/** Which dialog, if any, is open on the outlet detail page. */
export type OutletDetailDialog =
  | { kind: 'none' }
  | { kind: 'rename' }
  | { kind: 'status' }
  | { kind: 'appoint' }
  | { kind: 'remove'; manager: StaffUser }
  | { kind: 'assign' }
  | { kind: 'editAssignment'; assignment: OutletAssignment };

export interface OutletDetailState {
  dialog: OutletDetailDialog;
}

export type OutletDetailAction =
  | { type: 'rename' }
  | { type: 'status' }
  | { type: 'appoint' }
  | { type: 'remove'; manager: StaffUser }
  | { type: 'assign' }
  | { type: 'editAssignment'; assignment: OutletAssignment }
  | { type: 'close' };

export const initialOutletDetailState: OutletDetailState = { dialog: { kind: 'none' } };

export function outletDetailReducer(state: OutletDetailState, action: OutletDetailAction): OutletDetailState {
  switch (action.type) {
    case 'rename':
      return { dialog: { kind: 'rename' } };
    case 'status':
      return { dialog: { kind: 'status' } };
    case 'appoint':
      return { dialog: { kind: 'appoint' } };
    case 'remove':
      return { dialog: { kind: 'remove', manager: action.manager } };
    case 'assign':
      return { dialog: { kind: 'assign' } };
    case 'editAssignment':
      return { dialog: { kind: 'editAssignment', assignment: action.assignment } };
    case 'close':
      return state.dialog.kind === 'none' ? state : initialOutletDetailState;
  }
}

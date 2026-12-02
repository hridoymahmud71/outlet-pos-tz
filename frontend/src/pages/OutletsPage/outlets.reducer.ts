import type { Outlet } from '@/types/api';

/** Which dialog, if any, is open on the outlets page. */
export type OutletsDialog =
  | { kind: 'none' }
  | { kind: 'create' }
  | { kind: 'rename'; outlet: Outlet }
  | { kind: 'status'; outlet: Outlet };

export interface OutletsState {
  dialog: OutletsDialog;
}

export type OutletsAction =
  | { type: 'create' }
  | { type: 'rename'; outlet: Outlet }
  | { type: 'status'; outlet: Outlet }
  | { type: 'close' };

export const initialOutletsState: OutletsState = { dialog: { kind: 'none' } };

export function outletsReducer(state: OutletsState, action: OutletsAction): OutletsState {
  switch (action.type) {
    case 'create':
      return { dialog: { kind: 'create' } };
    case 'rename':
      return { dialog: { kind: 'rename', outlet: action.outlet } };
    case 'status':
      return { dialog: { kind: 'status', outlet: action.outlet } };
    case 'close':
      return state.dialog.kind === 'none' ? state : initialOutletsState;
  }
}

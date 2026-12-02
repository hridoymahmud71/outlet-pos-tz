import { describe, expect, it } from 'vitest';
import { initialRolesState, rolesReducer } from '@/pages/RolesPage/roles.reducer';
import type { Role } from '@/types/api';

const role = { slug: 'cashier', name: 'Cashier' } as Role;

describe('rolesReducer', () => {
  it('starts with no dialog open', () => {
    expect(initialRolesState.dialog.kind).toBe('none');
  });

  it('opens the create, open and delete dialogs', () => {
    expect(rolesReducer(initialRolesState, { type: 'create' }).dialog).toEqual({ kind: 'create' });
    expect(rolesReducer(initialRolesState, { type: 'open', role }).dialog).toEqual({ kind: 'open', role });
    expect(rolesReducer(initialRolesState, { type: 'delete', role }).dialog).toEqual({ kind: 'delete', role });
  });

  it('closes whatever is open, and keeps the same state when nothing is', () => {
    const open = rolesReducer(initialRolesState, { type: 'open', role });
    expect(rolesReducer(open, { type: 'close' })).toEqual(initialRolesState);
    expect(rolesReducer(initialRolesState, { type: 'close' })).toBe(initialRolesState);
  });
});

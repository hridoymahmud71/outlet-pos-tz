import { describe, expect, it } from 'vitest';
import { initialUsersState, usersReducer } from '@/pages/UsersPage/users.reducer';
import { initialUserDetailState, userDetailReducer } from '@/pages/UserDetailPage/userDetail.reducer';
import type { StaffUser } from '@/types/api';

const user = { username: 'mina', name: 'Mina' } as StaffUser;

describe('usersReducer', () => {
  it('starts with no dialog open', () => {
    expect(initialUsersState.dialog.kind).toBe('none');
  });

  it('opens the create, edit and roles dialogs', () => {
    expect(usersReducer(initialUsersState, { type: 'create' }).dialog).toEqual({ kind: 'create' });
    expect(usersReducer(initialUsersState, { type: 'edit', user }).dialog).toEqual({ kind: 'edit', user });
    expect(usersReducer(initialUsersState, { type: 'roles', user }).dialog).toEqual({ kind: 'roles', user });
  });

  it('closes whatever is open, and keeps the same state when nothing is', () => {
    const open = usersReducer(initialUsersState, { type: 'edit', user });
    expect(usersReducer(open, { type: 'close' })).toEqual(initialUsersState);
    expect(usersReducer(initialUsersState, { type: 'close' })).toBe(initialUsersState);
  });
});

describe('userDetailReducer', () => {
  it('opens the edit and roles dialogs and closes them', () => {
    const edit = userDetailReducer(initialUserDetailState, { type: 'edit' });
    expect(edit.dialog).toEqual({ kind: 'edit' });
    expect(userDetailReducer(edit, { type: 'roles' }).dialog).toEqual({ kind: 'roles' });
    expect(userDetailReducer(edit, { type: 'close' })).toEqual(initialUserDetailState);
  });
});

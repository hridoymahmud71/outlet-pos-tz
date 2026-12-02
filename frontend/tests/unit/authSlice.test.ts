import reducer, { initialAuthState, logout, setProfile, setSession } from '@/store/authSlice';
import type { LoginResult } from '@/types/api';

const login: LoginResult = {
  token: 'tok',
  expires_at: '2030-01-01T00:00:00Z',
  user: { username: 'ana', name: 'Ana', email: 'a@x.test', outlet: null, roles: [] },
  permissions: ['reports.view_all'],
};

describe('authSlice', () => {
  it('starts signed out', () => {
    expect(reducer(undefined, { type: 'init' })).toEqual(initialAuthState);
  });

  it('stores the session after login', () => {
    const state = reducer(initialAuthState, setSession(login));
    expect(state).toMatchObject({ token: 'tok', permissions: ['reports.view_all'] });
    expect(state.user?.username).toBe('ana');
  });

  it('refreshes permissions without touching the token', () => {
    const signedIn = reducer(initialAuthState, setSession(login));
    const next = reducer(signedIn, setProfile({ user: login.user, permissions: ['outlets.manage'] }));
    expect(next.token).toBe('tok');
    expect(next.permissions).toEqual(['outlets.manage']);
  });

  it('clears everything on logout', () => {
    const signedIn = reducer(initialAuthState, setSession(login));
    expect(reducer(signedIn, logout())).toEqual(initialAuthState);
  });
});

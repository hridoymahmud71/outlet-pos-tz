import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { AuthUser, LoginResult, Profile } from '@/types/api';

export interface AuthState {
  token: string | null;
  expires_at: string | null;
  user: AuthUser | null;
  permissions: string[];
}

export const initialAuthState: AuthState = {
  token: null,
  expires_at: null,
  user: null,
  permissions: [],
};

const authSlice = createSlice({
  name: 'auth',
  initialState: initialAuthState,
  reducers: {
    /** After a successful login. */
    setSession(_state, action: PayloadAction<LoginResult>) {
      const { token, expires_at, user, permissions } = action.payload;
      return { token, expires_at, user, permissions };
    },
    /** After GET /auth/me: permissions may have changed since login. */
    setProfile(state, action: PayloadAction<Profile>) {
      state.user = action.payload.user;
      state.permissions = action.payload.permissions;
    },
    logout: () => initialAuthState,
  },
});

export const { setSession, setProfile, logout } = authSlice.actions;
export default authSlice.reducer;

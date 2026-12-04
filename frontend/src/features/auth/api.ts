import { api } from '@/lib/api';
import type { ApiSuccess, LoginResult, Profile } from '@/types/api';

export interface LoginInput {
  identifier: string;
  password: string;
}

export const login = async (input: LoginInput) =>
  (await api.post<ApiSuccess<LoginResult>>('/auth/login', input)).data.data;

// Quiet: a sign-out that cannot reach the server still signs out here, and says so itself.
export const logout = () => api.post('/auth/logout', undefined, { quiet: true });

/** Who the token belongs to and what they may do right now (roles may have changed since login). */
// Quiet: if it fails the saved permissions are used, which needs no announcement.
export const getProfile = async () => (await api.get<ApiSuccess<Profile>>('/auth/me', { quiet: true })).data.data;

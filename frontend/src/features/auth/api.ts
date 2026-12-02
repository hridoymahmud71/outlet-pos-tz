import { api } from '@/lib/api';
import type { ApiSuccess, LoginResult, Profile } from '@/types/api';

export interface LoginInput {
  identifier: string;
  password: string;
}

export const login = async (input: LoginInput) =>
  (await api.post<ApiSuccess<LoginResult>>('/auth/login', input)).data.data;

export const logout = () => api.post('/auth/logout');

/** Who the token belongs to and what they may do right now (roles may have changed since login). */
export const getProfile = async () => (await api.get<ApiSuccess<Profile>>('/auth/me')).data.data;

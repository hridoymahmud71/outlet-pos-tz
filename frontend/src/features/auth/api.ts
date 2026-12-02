import { api } from '@/lib/api';
import type { ApiSuccess, LoginResult } from '@/types/api';

export interface LoginInput {
  identifier: string;
  password: string;
}

export const login = async (input: LoginInput) =>
  (await api.post<ApiSuccess<LoginResult>>('/auth/login', input)).data.data;

export const logout = () => api.post('/auth/logout');

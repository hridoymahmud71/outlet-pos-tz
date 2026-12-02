import { api } from '@/lib/api';
import type { ApiSuccess, StaffUser } from '@/types/api';

export interface UserListParams {
  page?: number;
  limit?: number;
  search?: string;
  is_active?: 'yes' | 'no';
}

export interface CreateUserInput {
  name: string;
  email: string;
  username: string;
  password: string;
  role_slugs: string[];
}

export interface UpdateUserInput {
  name?: string;
  email?: string;
  password?: string;
  is_active?: boolean;
}

export const listHqUsers = async (params: UserListParams) => {
  const res = await api.get<ApiSuccess<StaffUser[]>>('/hq/users', { params });
  return { items: res.data.data, meta: res.data.meta! };
};

export const getHqUser = async (username: string) =>
  (await api.get<ApiSuccess<StaffUser>>(`/hq/users/${username}`)).data.data;

export const createHqUser = async (input: CreateUserInput) =>
  (await api.post<ApiSuccess<StaffUser>>('/hq/users', input)).data.data;

export const updateHqUser = async (username: string, input: UpdateUserInput) =>
  (await api.patch<ApiSuccess<StaffUser>>(`/hq/users/${username}`, input)).data.data;

export const setHqUserRoles = async (username: string, roleSlugs: string[]) =>
  (await api.put<ApiSuccess<StaffUser>>(`/hq/users/${username}/roles`, { role_slugs: roleSlugs })).data.data;

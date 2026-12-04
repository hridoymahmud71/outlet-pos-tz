import { api } from '@/lib/api';
import { usersPath, type Scope } from '@/lib/scope';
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

/** Users of head office or of one outlet, depending on the scope. */
export const listUsers = async (scope: Scope, params: UserListParams) => {
  const res = await api.get<ApiSuccess<StaffUser[]>>(usersPath(scope), { params });
  return { items: res.data.data, meta: res.data.meta! };
};

export const getUser = async (scope: Scope, username: string) =>
  (await api.get<ApiSuccess<StaffUser>>(`${usersPath(scope)}/${username}`)).data.data;

export const createUser = async (scope: Scope, input: CreateUserInput) =>
  (await api.post<ApiSuccess<StaffUser>>(usersPath(scope), input)).data.data;

export const updateUser = async (scope: Scope, username: string, input: UpdateUserInput) =>
  (await api.patch<ApiSuccess<StaffUser>>(`${usersPath(scope)}/${username}`, input)).data.data;

export const setUserRoles = async (scope: Scope, username: string, roleSlugs: string[]) =>
  (await api.put<ApiSuccess<StaffUser>>(`${usersPath(scope)}/${username}/roles`, { role_slugs: roleSlugs })).data.data;

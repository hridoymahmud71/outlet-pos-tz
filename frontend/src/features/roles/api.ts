import { api } from '@/lib/api';
import type { ApiSuccess, PermissionInfo, Role } from '@/types/api';

export interface RoleInput {
  name: string;
  permissions: string[];
}

/** The HQ role list (needs hq.roles.manage). */
export const listHqRoles = async () => (await api.get<ApiSuccess<Role[]>>('/hq/roles')).data.data;

/** The fixed permission catalog, with a description for each code. */
export const listPermissions = async () =>
  (await api.get<ApiSuccess<PermissionInfo[]>>('/permissions')).data.data;

export const createHqRole = async (input: RoleInput) =>
  (await api.post<ApiSuccess<Role>>('/hq/roles', input)).data.data;

export const updateHqRole = async (slug: string, input: Partial<RoleInput>) =>
  (await api.patch<ApiSuccess<Role>>(`/hq/roles/${slug}`, input)).data.data;

export const deleteHqRole = async (slug: string) => {
  await api.delete(`/hq/roles/${slug}`);
};

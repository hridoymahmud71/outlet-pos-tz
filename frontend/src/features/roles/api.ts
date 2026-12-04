import { api } from '@/lib/api';
import { rolesPath, type Scope } from '@/lib/scope';
import type { ApiSuccess, PermissionInfo, Role } from '@/types/api';

export interface RoleInput {
  name: string;
  permissions: string[];
}

/** The roles of head office or of one outlet, depending on the scope. */
export const listRoles = async (scope: Scope) => (await api.get<ApiSuccess<Role[]>>(rolesPath(scope))).data.data;

/**
 * The fixed permission catalog, with a description for each code. An outlet's roles can hold outlet
 * permissions only, so for an outlet the server is asked for just those.
 */
export const listPermissions = async (scope: Scope) =>
  (
    await api.get<ApiSuccess<PermissionInfo[]>>('/permissions', {
      params: scope.kind === 'outlet' ? { scope: 'OUTLET' } : undefined,
    })
  ).data.data;

export const createRole = async (scope: Scope, input: RoleInput) =>
  (await api.post<ApiSuccess<Role>>(rolesPath(scope), input)).data.data;

export const updateRole = async (scope: Scope, slug: string, input: Partial<RoleInput>) =>
  (await api.patch<ApiSuccess<Role>>(`${rolesPath(scope)}/${slug}`, input)).data.data;

export const deleteRole = async (scope: Scope, slug: string) => {
  await api.delete(`${rolesPath(scope)}/${slug}`);
};

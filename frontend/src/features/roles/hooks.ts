import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Scope } from '@/lib/scope';
import { toast } from '@/lib/toast';
import { createRole, deleteRole, updateRole, type RoleInput } from './api';
import { permissionsQuery, rolesQuery, roleKeys } from './queries';

/** The roles of the scope, for the roles page and for pickers. */
export const useRoles = (scope: Scope) => useQuery(rolesQuery(scope));
export const usePermissions = (scope: Scope) => useQuery(permissionsQuery(scope));

/** Role changes also change what users show as their roles, so refresh both. */
const useRefreshRoles = () => {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: roleKeys.all }),
      queryClient.invalidateQueries({ queryKey: ['users'] }),
    ]);
};

export const useCreateRole = (scope: Scope) => {
  const refresh = useRefreshRoles();
  return useMutation({
    mutationFn: (input: RoleInput) => createRole(scope, input),
    onSuccess: () => {
      void refresh();
      toast.success('Role created');
    },
  });
};

export const useUpdateRole = (scope: Scope, slug: string) => {
  const refresh = useRefreshRoles();
  return useMutation({
    mutationFn: (input: Partial<RoleInput>) => updateRole(scope, slug, input),
    onSuccess: () => {
      void refresh();
      toast.success('Role updated');
    },
  });
};

export const useDeleteRole = (scope: Scope) => {
  const refresh = useRefreshRoles();
  return useMutation({
    mutationFn: (slug: string) => deleteRole(scope, slug),
    onSuccess: () => {
      void refresh();
      toast.success('Role deleted');
    },
  });
};

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from '@/lib/toast';
import { createHqRole, deleteHqRole, updateHqRole, type RoleInput } from './api';
import { hqRolesQuery, permissionsQuery, roleKeys } from './queries';

/** Every HQ role, for the roles page and for pickers. */
export const useHqRoles = () => useQuery(hqRolesQuery);
export const usePermissions = () => useQuery(permissionsQuery);

/** Role changes also change what users show as their roles, so refresh both. */
const useRefreshRoles = () => {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: roleKeys.all }),
      queryClient.invalidateQueries({ queryKey: ['users'] }),
    ]);
};

export const useCreateRole = () => {
  const refresh = useRefreshRoles();
  return useMutation({
    mutationFn: (input: RoleInput) => createHqRole(input),
    onSuccess: () => {
      void refresh();
      toast.success('Role created');
    },
  });
};

export const useUpdateRole = (slug: string) => {
  const refresh = useRefreshRoles();
  return useMutation({
    mutationFn: (input: Partial<RoleInput>) => updateHqRole(slug, input),
    onSuccess: () => {
      void refresh();
      toast.success('Role updated');
    },
  });
};

export const useDeleteRole = () => {
  const refresh = useRefreshRoles();
  return useMutation({
    mutationFn: (slug: string) => deleteHqRole(slug),
    onSuccess: () => {
      void refresh();
      toast.success('Role deleted');
    },
  });
};

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Scope } from '@/lib/scope';
import { toast } from '@/lib/toast';
import {
  createUser,
  setUserRoles,
  updateUser,
  type CreateUserInput,
  type UpdateUserInput,
  type UserListParams,
} from './api';
import { userKeys, userListQuery, userQuery } from './queries';

export const useUserList = (scope: Scope, params: UserListParams) => useQuery(userListQuery(scope, params));
export const useUser = (scope: Scope, username: string) => useQuery(userQuery(scope, username));

/** Refreshes every cached user list and detail after a change. */
const useRefreshUsers = () => {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: userKeys.all });
};

export const useCreateUser = (scope: Scope) => {
  const refresh = useRefreshUsers();
  return useMutation({
    mutationFn: (input: CreateUserInput) => createUser(scope, input),
    onSuccess: () => {
      void refresh();
      toast.success('User created');
    },
  });
};

export const useUpdateUser = (scope: Scope, username: string) => {
  const refresh = useRefreshUsers();
  return useMutation({
    mutationFn: (input: UpdateUserInput) => updateUser(scope, username, input),
    onSuccess: () => {
      void refresh();
      toast.success('User updated');
    },
  });
};

export const useSetUserRoles = (scope: Scope, username: string) => {
  const refresh = useRefreshUsers();
  return useMutation({
    mutationFn: (roleSlugs: string[]) => setUserRoles(scope, username, roleSlugs),
    onSuccess: () => {
      void refresh();
      toast.success('Roles updated');
    },
  });
};

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from '@/lib/toast';
import {
  createHqUser,
  setHqUserRoles,
  updateHqUser,
  type CreateUserInput,
  type UpdateUserInput,
  type UserListParams,
} from './api';
import { userKeys, userListQuery, userQuery } from './queries';

export const useUserList = (params: UserListParams) => useQuery(userListQuery(params));
export const useUser = (username: string) => useQuery(userQuery(username));

/** Refreshes every cached user list and detail after a change. */
const useRefreshUsers = () => {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: userKeys.all });
};

export const useCreateUser = () => {
  const refresh = useRefreshUsers();
  return useMutation({
    mutationFn: (input: CreateUserInput) => createHqUser(input),
    onSuccess: () => {
      void refresh();
      toast.success('User created');
    },
  });
};

export const useUpdateUser = (username: string) => {
  const refresh = useRefreshUsers();
  return useMutation({
    mutationFn: (input: UpdateUserInput) => updateHqUser(username, input),
    onSuccess: () => {
      void refresh();
      toast.success('User updated');
    },
  });
};

export const useSetUserRoles = (username: string) => {
  const refresh = useRefreshUsers();
  return useMutation({
    mutationFn: (roleSlugs: string[]) => setHqUserRoles(username, roleSlugs),
    onSuccess: () => {
      void refresh();
      toast.success('Roles updated');
    },
  });
};

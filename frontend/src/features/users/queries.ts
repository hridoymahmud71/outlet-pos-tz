import { keepPreviousData, queryOptions } from '@tanstack/react-query';
import { getHqUser, listHqUsers, type UserListParams } from './api';

export const userKeys = {
  all: ['users'] as const,
  list: (params: UserListParams) => [...userKeys.all, 'list', params] as const,
  one: (username: string) => [...userKeys.all, 'one', username] as const,
};

export const userListQuery = (params: UserListParams) =>
  queryOptions({
    queryKey: userKeys.list(params),
    queryFn: () => listHqUsers(params),
    placeholderData: keepPreviousData,
  });

export const userQuery = (username: string) =>
  queryOptions({ queryKey: userKeys.one(username), queryFn: () => getHqUser(username) });

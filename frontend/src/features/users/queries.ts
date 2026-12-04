import { keepPreviousData, queryOptions } from '@tanstack/react-query';
import { scopeKey, type Scope } from '@/lib/scope';
import { getUser, listUsers, type UserListParams } from './api';

export const userKeys = {
  all: ['users'] as const,
  list: (scope: Scope, params: UserListParams) => [...userKeys.all, scopeKey(scope), 'list', params] as const,
  one: (scope: Scope, username: string) => [...userKeys.all, scopeKey(scope), 'one', username] as const,
};

export const userListQuery = (scope: Scope, params: UserListParams) =>
  queryOptions({
    queryKey: userKeys.list(scope, params),
    queryFn: () => listUsers(scope, params),
    placeholderData: keepPreviousData,
  });

export const userQuery = (scope: Scope, username: string) =>
  queryOptions({ queryKey: userKeys.one(scope, username), queryFn: () => getUser(scope, username) });

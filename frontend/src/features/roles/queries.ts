import { queryOptions } from '@tanstack/react-query';
import { scopeKey, type Scope } from '@/lib/scope';
import { listPermissions, listRoles } from './api';

export const roleKeys = {
  all: ['roles'] as const,
  list: (scope: Scope) => ['roles', scopeKey(scope), 'list'] as const,
  permissions: (scope: Scope) => ['roles', scopeKey(scope), 'permissions'] as const,
};

export const rolesQuery = (scope: Scope) =>
  queryOptions({ queryKey: roleKeys.list(scope), queryFn: () => listRoles(scope), staleTime: 30_000 });

/** The catalog is fixed (seeded), so it can be cached for a long time. */
export const permissionsQuery = (scope: Scope) =>
  queryOptions({
    queryKey: roleKeys.permissions(scope),
    queryFn: () => listPermissions(scope),
    staleTime: 10 * 60_000,
  });

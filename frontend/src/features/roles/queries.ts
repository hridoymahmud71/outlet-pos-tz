import { queryOptions } from '@tanstack/react-query';
import { listHqRoles, listPermissions } from './api';

export const roleKeys = {
  all: ['roles'] as const,
  hq: ['roles', 'hq'] as const,
  permissions: ['roles', 'permissions'] as const,
};

export const hqRolesQuery = queryOptions({ queryKey: roleKeys.hq, queryFn: listHqRoles, staleTime: 30_000 });

/** The catalog is fixed (seeded), so it can be cached for a long time. */
export const permissionsQuery = queryOptions({
  queryKey: roleKeys.permissions,
  queryFn: listPermissions,
  staleTime: 10 * 60_000,
});

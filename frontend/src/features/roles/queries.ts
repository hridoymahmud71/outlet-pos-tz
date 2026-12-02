import { queryOptions } from '@tanstack/react-query';
import { listHqRoles } from './api';

export const roleKeys = {
  all: ['roles'] as const,
  hq: ['roles', 'hq'] as const,
};

export const hqRolesQuery = queryOptions({ queryKey: roleKeys.hq, queryFn: listHqRoles, staleTime: 30_000 });

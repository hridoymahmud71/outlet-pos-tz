import { keepPreviousData, queryOptions } from '@tanstack/react-query';
import { scopeKey, type Scope } from '@/lib/scope';
import { listAuditLogs, type AuditListParams } from './api';

export const auditKeys = {
  all: ['audit'] as const,
  list: (scope: Scope, params: AuditListParams) => [...auditKeys.all, scopeKey(scope), 'list', params] as const,
};

export const auditListQuery = (scope: Scope, params: AuditListParams) =>
  queryOptions({
    queryKey: auditKeys.list(scope, params),
    queryFn: () => listAuditLogs(scope, params),
    placeholderData: keepPreviousData,
  });

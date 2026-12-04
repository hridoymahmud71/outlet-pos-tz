import { useQuery } from '@tanstack/react-query';
import type { Scope } from '@/lib/scope';
import type { AuditListParams } from './api';
import { auditListQuery } from './queries';

export const useAuditList = (scope: Scope, params: AuditListParams) => useQuery(auditListQuery(scope, params));

import { useQuery } from '@tanstack/react-query';
import type { AuditListParams } from './api';
import { auditListQuery } from './queries';

export const useAuditList = (params: AuditListParams) => useQuery(auditListQuery(params));

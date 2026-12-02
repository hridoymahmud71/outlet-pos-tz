import { api } from '@/lib/api';
import type { ApiSuccess, AuditEntry } from '@/types/api';

export interface AuditListParams {
  page?: number;
  limit?: number;
  event_type?: string;
  outlet?: string;
  /** yes = only head-office events (no outlet). */
  hq?: 'yes';
  /** Inclusive days, YYYY-MM-DD. */
  from?: string;
  to?: string;
}

export const listAuditLogs = async (params: AuditListParams) => {
  const res = await api.get<ApiSuccess<AuditEntry[]>>('/audit-logs', { params });
  return { items: res.data.data, meta: res.data.meta! };
};

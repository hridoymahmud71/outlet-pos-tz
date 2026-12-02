import { api } from '@/lib/api';
import { browserTimeZone } from '@/lib/timeZone';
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
  // The days are days in the viewer's zone, so the day picked is the day the page shows.
  const res = await api.get<ApiSuccess<AuditEntry[]>>('/audit-logs', { params: { ...params, tz: browserTimeZone() } });
  return { items: res.data.data, meta: res.data.meta! };
};

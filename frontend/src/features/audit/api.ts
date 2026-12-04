import { api } from '@/lib/api';
import { auditPath, type Scope } from '@/lib/scope';
import { browserTimeZone } from '@/lib/timeZone';
import type { ApiSuccess, AuditEntry } from '@/types/api';

export interface AuditListParams {
  page?: number;
  limit?: number;
  event_type?: string;
  /** Head office only: narrow to one outlet. */
  outlet?: string;
  /** Head office only: yes = only head-office events (no outlet). */
  hq?: 'yes';
  /** Inclusive days, YYYY-MM-DD. */
  from?: string;
  to?: string;
}

/** The audit trail of everything (head office) or of one outlet, depending on the scope. */
export const listAuditLogs = async (scope: Scope, params: AuditListParams) => {
  // The days are days in the viewer's zone, so the day picked is the day the page shows.
  const res = await api.get<ApiSuccess<AuditEntry[]>>(auditPath(scope), {
    params: { ...params, tz: browserTimeZone() },
  });
  return { items: res.data.data, meta: res.data.meta! };
};

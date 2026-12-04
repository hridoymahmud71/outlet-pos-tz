import { z } from 'zod';
import { AUDIT_EVENTS } from './events';

const EVENT_TYPES = AUDIT_EVENTS.map(([type]) => type) as [string, ...string[]];
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

/** The list filters, as they appear in the address bar. Anything invalid is dropped. */
export const auditSearchSchema = z.object({
  page: z.coerce.number().int().min(1).optional().catch(undefined),
  event_type: z.enum(EVENT_TYPES).optional().catch(undefined),
  outlet: z.string().optional().catch(undefined),
  hq: z.literal('yes').optional().catch(undefined),
  from: day.optional().catch(undefined),
  to: day.optional().catch(undefined),
});
export type AuditFilters = z.infer<typeof auditSearchSchema>;

/** An outlet's own trail: no outlet or head-office filter, the page is already about one outlet. */
export const outletAuditSearchSchema = auditSearchSchema.omit({ outlet: true, hq: true });

/** True when both days are set and the range runs backwards. */
export const isBackwards = (filters: Pick<AuditFilters, 'from' | 'to'>) =>
  !!filters.from && !!filters.to && filters.from > filters.to;

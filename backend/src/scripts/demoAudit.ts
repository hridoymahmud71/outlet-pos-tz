import { buildEvent, EventInput } from '../events/eventTypes';
import { auditRepository } from '../modules/audit/audit.repository';

/** One audit line to write, with the moment it should be dated. */
export type DemoAuditLine = EventInput & { at: Date };

/**
 * Writes audit lines for demo data. The seed scripts do not go through the web API, so no
 * events fire; this records the same lines the real code would have, in the same shape
 * (same event types, entity ids and payload fields), dated as given. Safe to repeat for
 * the same events: each line gets its own id, so use it once per seeded fact.
 */
export const writeDemoAudit = async (lines: DemoAuditLine[]) => {
  for (const { at, ...input } of lines) {
    const event = buildEvent(input);
    await auditRepository.record({ ...event, occurred_at: at.toISOString() });
  }
  return lines.length;
};

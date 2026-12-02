import { eventBus } from '../../events/eventBus';
import { auditRepository } from './audit.repository';

/** Every event becomes one append-only audit row. */
export const registerAuditListeners = () => {
  eventBus.subscribe('*', async (event) => {
    await auditRepository.record(event);
  });
};

import { eventBus } from '../../events/eventBus';
import { DomainEvent, EVENT } from '../../events/eventTypes';
import { businessDay } from '../../utils/date.utils';
import { reportsRepository } from './reports.repository';

/** A sale or a void changes one outlet-day: recompute just that day. */
const refreshDay = async (event: DomainEvent) => {
  if (event.outlet_id === null) return;
  const soldAt = String(event.payload.sold_at ?? event.occurred_at);
  await reportsRepository.recomputeDay(event.outlet_id, businessDay(soldAt));
};

export const registerReportsListeners = () => {
  eventBus.subscribe(EVENT.SALE_COMPLETED, refreshDay);
  eventBus.subscribe(EVENT.SALE_VOIDED, refreshDay);
};

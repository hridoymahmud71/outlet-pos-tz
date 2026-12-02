import { cache } from '../../cache/cache.service';
import { eventBus } from '../../events/eventBus';
import { DomainEvent, EVENT } from '../../events/eventTypes';
import { businessDay } from '../../utils/date.utils';
import { reportsRepository } from './reports.repository';
import { ALL_OUTLETS_TAG, outletTag } from './reports.service';

/**
 * A sale or a void changes one outlet-day: recompute just that day, then drop the cached
 * reports that include it. The order matters: dropping first would let a request refill
 * the cache with the old numbers.
 */
const refreshDay = async (event: DomainEvent) => {
  if (event.outlet_id === null) return;
  const soldAt = String(event.payload.sold_at ?? event.occurred_at);
  await reportsRepository.recomputeDay(event.outlet_id, businessDay(soldAt));
  cache.delByTag(ALL_OUTLETS_TAG);
  cache.delByTag(outletTag(event.outlet_id));
};

export const registerReportsListeners = () => {
  eventBus.subscribe(EVENT.SALE_COMPLETED, refreshDay);
  eventBus.subscribe(EVENT.SALE_VOIDED, refreshDay);
};

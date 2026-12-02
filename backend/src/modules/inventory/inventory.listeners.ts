import { eventBus } from '../../events/eventBus';
import { DomainEvent, EVENT } from '../../events/eventTypes';

/** True only for the change that takes stock from above the threshold to at or below it. */
const crossedDown = (before: number, after: number, threshold: number) =>
  before > threshold && after <= threshold;

const lowStock = (
  event: DomainEvent,
  slug: string,
  quantity: number,
  threshold: number
) =>
  eventBus.publish({
    type: EVENT.INVENTORY_LOW_STOCK,
    actorUserId: event.actor_user_id,
    outletId: event.outlet_id,
    entityType: 'product',
    entityId: slug,
    payload: { quantity, low_stock_threshold: threshold, caused_by: event.type },
  });

export const registerInventoryListeners = () => {
  eventBus.subscribe(EVENT.SALE_COMPLETED, (event) => {
    const items = (event.payload.items ?? []) as {
      product_slug: string;
      quantity: number;
      stock_after: number;
      low_stock_threshold: number;
    }[];
    for (const item of items) {
      const before = item.stock_after + item.quantity;
      if (crossedDown(before, item.stock_after, item.low_stock_threshold)) {
        lowStock(event, item.product_slug, item.stock_after, item.low_stock_threshold);
      }
    }
  });

  eventBus.subscribe(EVENT.INVENTORY_ADJUSTED, (event) => {
    const { quantity_before, quantity_after, low_stock_threshold } = event.payload as {
      quantity_before: number;
      quantity_after: number;
      low_stock_threshold: number;
    };
    if (crossedDown(quantity_before, quantity_after, low_stock_threshold)) {
      lowStock(event, event.entity_id, quantity_after, low_stock_threshold);
    }
  });
};

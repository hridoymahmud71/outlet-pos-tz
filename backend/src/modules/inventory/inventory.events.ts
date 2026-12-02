import { Request } from 'express';
import { EVENT, EventInput } from '../../events/eventTypes';

/** quantity_before is derived: the change was applied atomically to give quantity_after. */
export const stockAdjusted = (
  req: Request,
  stock: { product_slug: string; quantity: number; low_stock_threshold: number }
): EventInput => {
  const change = Number(req.body.change ?? 0);
  return {
    type: EVENT.INVENTORY_ADJUSTED,
    actorUserId: req.auth!.user.id,
    outletId: req.outlet!.id,
    entityType: 'product',
    entityId: stock.product_slug,
    payload: {
      change,
      quantity_before: stock.quantity - change,
      quantity_after: stock.quantity,
      low_stock_threshold: stock.low_stock_threshold,
    },
  };
};

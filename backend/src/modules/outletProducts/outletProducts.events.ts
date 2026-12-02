import { Request } from 'express';
import { EVENT, EventInput } from '../../events/eventTypes';

export const productAssigned = (
  req: Request,
  assignment: {
    product_slug: string;
    price_override: string | null;
    effective_price: string;
    is_active: boolean;
  }
): EventInput => ({
  type: EVENT.OUTLET_PRODUCT_ASSIGNED,
  actorUserId: req.auth!.user.id,
  outletId: req.outlet!.id,
  entityType: 'product',
  entityId: assignment.product_slug,
  payload: {
    price_override: assignment.price_override,
    effective_price: assignment.effective_price,
    is_active: assignment.is_active,
  },
});

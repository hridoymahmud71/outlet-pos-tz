import { Request } from 'express';
import { EVENT, EventInput } from '../../events/eventTypes';

type ProductResult = {
  slug: string;
  sku: string;
  name: string;
  base_price: string;
  status: string;
};

const base = (req: Request) => ({
  actorUserId: req.auth!.user.id,
  outletId: null,
  entityType: 'product',
});

export const productCreated = (req: Request, product: ProductResult): EventInput => ({
  ...base(req),
  type: EVENT.PRODUCT_CREATED,
  entityId: product.slug,
  payload: {
    sku: product.sku,
    name: product.name,
    base_price: product.base_price,
    status: product.status,
  },
});

export const productUpdated = (req: Request, product: ProductResult): EventInput => ({
  ...base(req),
  type: EVENT.PRODUCT_UPDATED,
  entityId: product.slug,
  payload: { fields: Object.keys(req.body ?? {}), base_price: product.base_price },
});

export const productStatusChanged = (req: Request, product: ProductResult): EventInput => ({
  ...base(req),
  type: EVENT.PRODUCT_STATUS_CHANGED,
  entityId: product.slug,
  payload: { status: product.status },
});

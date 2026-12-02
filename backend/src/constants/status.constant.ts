/** Value lists mirrored by CHECK constraints in the schema. */

export const SCOPE = { HQ: 'HQ', OUTLET: 'OUTLET' } as const;
export type Scope = (typeof SCOPE)[keyof typeof SCOPE];

export const OUTLET_STATUS = {
  UPCOMING: 'UPCOMING',
  ACTIVE: 'ACTIVE',
  TEMPORARILY_CLOSED: 'TEMPORARILY_CLOSED',
  CLOSED: 'CLOSED',
} as const;
export type OutletStatus = (typeof OUTLET_STATUS)[keyof typeof OUTLET_STATUS];

export const PRODUCT_STATUS = {
  UPCOMING: 'UPCOMING',
  ACTIVE: 'ACTIVE',
  INACTIVE: 'INACTIVE',
  DISCONTINUED: 'DISCONTINUED',
} as const;
export type ProductStatus = (typeof PRODUCT_STATUS)[keyof typeof PRODUCT_STATUS];

export const SALE_STATUS = { COMPLETED: 'COMPLETED', VOIDED: 'VOIDED' } as const;
export type SaleStatus = (typeof SALE_STATUS)[keyof typeof SALE_STATUS];

export const PAYMENT_METHOD = { CASH: 'CASH', CARD: 'CARD' } as const;
export type PaymentMethod = (typeof PAYMENT_METHOD)[keyof typeof PAYMENT_METHOD];

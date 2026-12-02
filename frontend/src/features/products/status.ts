import type { ProductStatus } from '@/types/api';

/** Which status a product may move to. Mirrors the backend rules (409 otherwise). */
export const PRODUCT_TRANSITIONS: Record<ProductStatus, ProductStatus[]> = {
  UPCOMING: ['ACTIVE', 'DISCONTINUED'],
  ACTIVE: ['INACTIVE', 'DISCONTINUED'],
  INACTIVE: ['ACTIVE', 'DISCONTINUED'],
  DISCONTINUED: [],
};

export const PRODUCT_STATUS_LABEL: Record<ProductStatus, string> = {
  UPCOMING: 'Upcoming',
  ACTIVE: 'Active',
  INACTIVE: 'Inactive',
  DISCONTINUED: 'Discontinued',
};

/** One line that tells the user what a status means. */
export const PRODUCT_STATUS_HELP: Record<ProductStatus, string> = {
  UPCOMING: 'Can be assigned and stocked, but not sold yet.',
  ACTIVE: 'On sale.',
  INACTIVE: 'Hidden from the tills for now. Can be switched back on.',
  DISCONTINUED: 'Clearance: sells while stock lasts, never restocked. Cannot be undone.',
};

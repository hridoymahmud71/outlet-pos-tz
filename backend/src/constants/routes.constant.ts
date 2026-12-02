/**
 * Version prefix, mounted once in routes.ts. Modules declare paths relative to it,
 * so a future /api/v2 is a new router, not a rename of every route.
 */
export const API_PREFIX = '/api';
export const API_VERSION = 'v1';
export const API_V1_BASE = `${API_PREFIX}/${API_VERSION}`;

export const ROUTES = {
  HEALTH: '/health',
  OUTLETS: {
    BASE: '/outlets',
    ONE: '/outlets/:outletSlug',
    STATUS: '/outlets/:outletSlug/status',
    MANAGERS: '/outlets/:outletSlug/managers',
    MANAGER: '/outlets/:outletSlug/managers/:username',
  },
  PRODUCTS: {
    BASE: '/products',
    CATEGORIES: '/products/categories',
    ONE: '/products/:productSlug',
    STATUS: '/products/:productSlug/status',
  },
  OUTLET_PRODUCTS: {
    BASE: '/outlets/:outletSlug/products',
    ONE: '/outlets/:outletSlug/products/:productSlug',
    CATALOG: '/outlets/:outletSlug/catalog',
    CATALOG_CATEGORIES: '/outlets/:outletSlug/catalog/categories',
  },
  INVENTORY: {
    BASE: '/outlets/:outletSlug/inventory',
    ONE: '/outlets/:outletSlug/inventory/:productSlug',
  },
  SALES: {
    BASE: '/outlets/:outletSlug/sales',
    ONE: '/outlets/:outletSlug/sales/:receiptNo',
    VOID: '/outlets/:outletSlug/sales/:receiptNo/void',
  },
  AUDIT: {
    BASE: '/audit-logs',
    OUTLET: '/outlets/:outletSlug/audit-logs',
  },
  REPORTS: {
    REVENUE_BY_OUTLET: '/reports/revenue-by-outlet',
    TOP_PRODUCTS: '/reports/top-products',
    OUTLET_SUMMARY: '/outlets/:outletSlug/reports/summary',
  },
  PERMISSIONS: '/permissions',
  ROLES: {
    HQ: '/hq/roles',
    HQ_ONE: '/hq/roles/:roleSlug',
    OUTLET: '/outlets/:outletSlug/roles',
    OUTLET_ONE: '/outlets/:outletSlug/roles/:roleSlug',
  },
  USERS: {
    HQ: '/hq/users',
    HQ_ONE: '/hq/users/:username',
    HQ_ROLES: '/hq/users/:username/roles',
    OUTLET: '/outlets/:outletSlug/users',
    OUTLET_ONE: '/outlets/:outletSlug/users/:username',
    OUTLET_ROLES: '/outlets/:outletSlug/users/:username/roles',
  },
  AUTH: {
    LOGIN: '/auth/login',
    LOGOUT: '/auth/logout',
    ME: '/auth/me',
  },
} as const;

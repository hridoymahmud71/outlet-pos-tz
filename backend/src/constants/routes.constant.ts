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
  },
  PERMISSIONS: '/permissions',
  ROLES: {
    HQ: '/hq/roles',
    HQ_ONE: '/hq/roles/:roleSlug',
    OUTLET: '/outlets/:outletSlug/roles',
    OUTLET_ONE: '/outlets/:outletSlug/roles/:roleSlug',
  },
  AUTH: {
    LOGIN: '/auth/login',
    LOGOUT: '/auth/logout',
    ME: '/auth/me',
  },
} as const;

/**
 * Version prefix, mounted once in routes.ts. Modules declare paths relative to it,
 * so a future /api/v2 is a new router, not a rename of every route.
 */
export const API_PREFIX = '/api';
export const API_VERSION = 'v1';
export const API_V1_BASE = `${API_PREFIX}/${API_VERSION}`;

export const ROUTES = {
  HEALTH: '/health',
} as const;

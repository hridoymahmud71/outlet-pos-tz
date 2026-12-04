import type { OutletStatus } from '@/types/api';

/** Which status an outlet may move to. Mirrors the backend rules (409 otherwise). CLOSED is final. */
export const OUTLET_TRANSITIONS: Record<OutletStatus, OutletStatus[]> = {
  UPCOMING: ['ACTIVE', 'CLOSED'],
  ACTIVE: ['TEMPORARILY_CLOSED', 'CLOSED'],
  TEMPORARILY_CLOSED: ['ACTIVE', 'CLOSED'],
  CLOSED: [],
};

export const OUTLET_STATUS_LABEL: Record<OutletStatus, string> = {
  UPCOMING: 'Upcoming',
  ACTIVE: 'Active',
  TEMPORARILY_CLOSED: 'Temporarily closed',
  CLOSED: 'Closed',
};

export const OUTLET_STATUS_HELP: Record<OutletStatus, string> = {
  UPCOMING: 'Being set up. Staff, catalog and stock can be prepared, but no sales yet.',
  ACTIVE: 'Open for business.',
  TEMPORARILY_CLOSED: 'Staff can sign in and look, but the till is off. Can be reopened.',
  CLOSED: 'Permanent. Staff are signed out and cannot sign in. HQ keeps all history. Cannot be undone.',
};

/** Permission codes the UI checks. The backend is the real gate; this only hides buttons and pages. */
export const PERM = {
  HQ_USERS_MANAGE: 'hq.users.manage',
  HQ_ROLES_MANAGE: 'hq.roles.manage',
  OUTLETS_MANAGE: 'outlets.manage',
  CATALOG_MANAGE: 'catalog.manage',
  CATALOG_ASSIGN: 'catalog.assign',
  REPORTS_VIEW_ALL: 'reports.view_all',
  AUDIT_VIEW_ALL: 'audit.view_all',
  /** Open any outlet's console without belonging to it. */
  OUTLETS_ACCESS: 'outlets.access',
  OUTLET_USERS_MANAGE: 'outlet.users.manage',
  OUTLET_ROLES_MANAGE: 'outlet.roles.manage',
  POS_SELL: 'pos.sell',
  SALES_VIEW: 'sales.view',
  SALES_VOID: 'sales.void',
  CATALOG_VIEW: 'catalog.view',
  INVENTORY_VIEW: 'inventory.view',
  INVENTORY_MANAGE: 'inventory.manage',
  OUTLET_REPORTS_VIEW: 'outlet.reports.view',
  OUTLET_AUDIT_VIEW: 'outlet.audit.view',
} as const;

export type PermissionCode = (typeof PERM)[keyof typeof PERM];

/** True when the user holds at least one of the codes (or no code is required). */
export const hasAny = (held: readonly string[], required?: string | readonly string[]) => {
  if (!required || required.length === 0) return true;
  const list = typeof required === 'string' ? [required] : required;
  return list.some((code) => held.includes(code));
};

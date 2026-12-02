/**
 * Fixed permission catalog. Must match the rows seeded by
 * migrations/2026-12/02/2026-12-02-006-seed-permissions-and-super-admin.sql
 * and migrations/2026-12/03/2026-12-03-001-outlets-access-permission.sql.
 */
export const PERMISSION = {
  // HQ scope
  HQ_USERS_MANAGE: 'hq.users.manage',
  HQ_ROLES_MANAGE: 'hq.roles.manage',
  OUTLETS_MANAGE: 'outlets.manage',
  CATALOG_MANAGE: 'catalog.manage',
  CATALOG_ASSIGN: 'catalog.assign',
  REPORTS_VIEW_ALL: 'reports.view_all',
  AUDIT_VIEW_ALL: 'audit.view_all',
  /** Work inside any outlet without being a member (see the rule in RequirePermission). */
  OUTLETS_ACCESS: 'outlets.access',
  // OUTLET scope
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

export type PermissionCode = (typeof PERMISSION)[keyof typeof PERMISSION];

export const OUTLET_PERMISSIONS: readonly PermissionCode[] = [
  PERMISSION.OUTLET_USERS_MANAGE,
  PERMISSION.OUTLET_ROLES_MANAGE,
  PERMISSION.POS_SELL,
  PERMISSION.SALES_VIEW,
  PERMISSION.SALES_VOID,
  PERMISSION.CATALOG_VIEW,
  PERMISSION.INVENTORY_VIEW,
  PERMISSION.INVENTORY_MANAGE,
  PERMISSION.OUTLET_REPORTS_VIEW,
  PERMISSION.OUTLET_AUDIT_VIEW,
];

export const SYSTEM_ROLE = {
  SUPER_ADMIN: { name: 'Super Admin', slug: 'super-admin' },
  OUTLET_MANAGER: { name: 'Outlet Manager', slug: 'outlet-manager' },
} as const;

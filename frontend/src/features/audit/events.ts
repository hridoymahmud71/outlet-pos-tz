/** Every event type the audit trail records, with a plain-language label. */
export const AUDIT_EVENTS = [
  ['outlet.created', 'Outlet created'],
  ['outlet.updated', 'Outlet renamed'],
  ['outlet.status_changed', 'Outlet status changed'],
  ['outlet.manager_appointed', 'Manager appointed'],
  ['outlet.manager_removed', 'Manager removed'],
  ['user.created', 'User created'],
  ['user.updated', 'User updated'],
  ['user.roles_changed', 'User roles changed'],
  ['role.created', 'Role created'],
  ['role.updated', 'Role updated'],
  ['role.deleted', 'Role deleted'],
  ['product.created', 'Product created'],
  ['product.updated', 'Product updated'],
  ['product.status_changed', 'Product status changed'],
  ['outlet_product.assigned', 'Product assigned to outlet'],
  ['inventory.adjusted', 'Stock adjusted'],
  ['inventory.low_stock', 'Low stock'],
  ['sale.completed', 'Sale completed'],
  ['sale.voided', 'Sale voided'],
] as const;

const LABEL: Record<string, string> = Object.fromEntries(AUDIT_EVENTS);

/** The label for an event type; an unknown type is shown as it is. */
export const eventLabel = (type: string) => LABEL[type] ?? type;

/** Catalog events belong to no outlet, so an outlet's own trail never has them. */
const HEAD_OFFICE_ONLY = new Set(['product.created', 'product.updated', 'product.status_changed']);

/** The event types worth offering as a filter: all of them for head office, those an outlet can have for an outlet. */
export const auditEventsFor = (kind: 'hq' | 'outlet') =>
  kind === 'hq' ? AUDIT_EVENTS : AUDIT_EVENTS.filter(([type]) => !HEAD_OFFICE_ONLY.has(type));

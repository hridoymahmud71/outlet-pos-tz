import { firstOpenPath } from '@/lib/landing';

const route = (fullPath: string, permission: string | string[] | undefined, order: number, nav = true) => ({
  fullPath,
  options: { staticData: { permission, nav: nav ? { order } : undefined } },
});

const outlet = [
  route('/outlet/$outletSlug/pos/', 'pos.sell', 1),
  route('/outlet/$outletSlug/sales/', 'sales.view', 2),
  route('/outlet/$outletSlug/inventory/', 'inventory.view', 3),
  route('/outlet/$outletSlug/audit/', 'outlet.audit.view', 7),
  route('/hq/dashboard/', 'reports.view_all', 1),
  route('/hq/users/', 'hq.users.manage', 3),
  route('/outlet/$outletSlug/hidden/', 'pos.sell', 0, false),
];

describe('firstOpenPath', () => {
  it('starts on the till for someone who can sell', () => {
    expect(firstOpenPath(outlet, '/outlet/$outletSlug/', ['pos.sell', 'sales.view'])).toBe('/outlet/$outletSlug/pos/');
  });

  it('starts on the first allowed page when the till is not allowed', () => {
    expect(firstOpenPath(outlet, '/outlet/$outletSlug/', ['inventory.view'])).toBe('/outlet/$outletSlug/inventory/');
    expect(firstOpenPath(outlet, '/outlet/$outletSlug/', ['outlet.audit.view', 'sales.view'])).toBe('/outlet/$outletSlug/sales/');
  });

  it('keeps the consoles apart and ignores pages that are not in the menu', () => {
    expect(firstOpenPath(outlet, '/hq/', ['hq.users.manage'])).toBe('/hq/users/');
    expect(firstOpenPath(outlet, '/hq/', ['pos.sell'])).toBeUndefined();
  });

  it('finds nothing when no permission matches', () => {
    expect(firstOpenPath(outlet, '/outlet/$outletSlug/', [])).toBeUndefined();
  });
});

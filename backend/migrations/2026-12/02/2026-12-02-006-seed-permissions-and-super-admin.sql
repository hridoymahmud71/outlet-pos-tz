-- Fixed permission catalog + the system "Super Admin" HQ role holding every permission.
-- Codes must match src/constants/permissions.constant.ts.
-- Outlet Manager roles are created per outlet by the application, not here.

INSERT INTO permissions (code, scope, description) VALUES
  ('hq.users.manage',      'HQ',     'Create and edit HQ users and their roles'),
  ('hq.roles.manage',      'HQ',     'Create and edit HQ roles'),
  ('outlets.manage',       'HQ',     'Create outlets, change their status and assign managers'),
  ('catalog.manage',       'HQ',     'Create and edit master catalog products'),
  ('catalog.assign',       'HQ',     'Assign products to outlets and override prices'),
  ('reports.view_all',     'HQ',     'View reports across all outlets'),
  ('audit.view_all',       'HQ',     'View the audit log for all outlets'),
  ('outlet.users.manage',  'OUTLET', 'Create and edit outlet staff and their roles'),
  ('outlet.roles.manage',  'OUTLET', 'Create and edit outlet roles'),
  ('pos.sell',             'OUTLET', 'Create sales at the POS'),
  ('sales.view',           'OUTLET', 'View sales and receipts'),
  ('sales.void',           'OUTLET', 'Void completed sales'),
  ('catalog.view',         'OUTLET', 'View the outlet catalog with prices and stock'),
  ('inventory.view',       'OUTLET', 'View outlet stock'),
  ('inventory.manage',     'OUTLET', 'Adjust outlet stock and low-stock thresholds'),
  ('outlet.reports.view',  'OUTLET', 'View the outlet''s own reports'),
  ('outlet.audit.view',    'OUTLET', 'View the outlet''s audit log');

INSERT INTO roles (outlet_id, scope, name, slug, is_system)
VALUES (NULL, 'HQ', 'Super Admin', 'super-admin', TRUE);

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
CROSS JOIN permissions p
WHERE r.slug = 'super-admin' AND r.outlet_id IS NULL;

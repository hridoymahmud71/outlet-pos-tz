-- New HQ permission: work inside any outlet without belonging to it.
-- Super Admin gets it right away; any other HQ role (an auditor, say) must be given it.
-- The code must match src/constants/permissions.constant.ts.
INSERT INTO permissions (code, scope, description)
VALUES ('outlets.access', 'HQ', 'Open any outlet''s console and use the outlet permissions held there without being a member');

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
CROSS JOIN permissions p
WHERE r.slug = 'super-admin' AND r.outlet_id IS NULL AND p.code = 'outlets.access';

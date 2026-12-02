-- Reverts 006-seed-permissions-and-super-admin
DELETE FROM role_permissions
WHERE role_id IN (SELECT id FROM roles WHERE slug = 'super-admin' AND outlet_id IS NULL);
DELETE FROM user_roles
WHERE role_id IN (SELECT id FROM roles WHERE slug = 'super-admin' AND outlet_id IS NULL);
DELETE FROM roles WHERE slug = 'super-admin' AND outlet_id IS NULL;
DELETE FROM permissions;

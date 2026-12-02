-- Reverts 2026-12-03-001-outlets-access-permission
DELETE FROM role_permissions
WHERE permission_id IN (SELECT id FROM permissions WHERE code = 'outlets.access');
DELETE FROM permissions WHERE code = 'outlets.access';

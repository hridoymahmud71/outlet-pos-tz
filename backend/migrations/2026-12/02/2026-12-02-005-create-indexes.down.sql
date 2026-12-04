-- Reverts 005-create-indexes
DROP INDEX IF EXISTS ix_outlet_daily_product_sales_sales_date;
DROP INDEX IF EXISTS ix_audit_logs_entity;
DROP INDEX IF EXISTS ix_audit_logs_event_type_created_at;
DROP INDEX IF EXISTS ix_audit_logs_outlet_created_at;
DROP INDEX IF EXISTS ix_sale_items_product_id;
DROP INDEX IF EXISTS ix_sales_outlet_created_at;
DROP INDEX IF EXISTS ix_outlet_products_product_id;
DROP INDEX IF EXISTS ix_products_sku_trgm;
DROP INDEX IF EXISTS ix_products_name_trgm;
DROP INDEX IF EXISTS ix_products_status_category;
DROP INDEX IF EXISTS ix_user_roles_role_id;
DROP INDEX IF EXISTS ix_role_permissions_permission_id;
DROP INDEX IF EXISTS ix_user_tokens_expires_at;
DROP INDEX IF EXISTS ix_user_tokens_user_id;
DROP INDEX IF EXISTS ix_users_outlet_id;
DROP EXTENSION IF EXISTS pg_trgm;

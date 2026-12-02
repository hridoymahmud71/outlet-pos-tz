-- Generated from schema-design/indexing.sql. Keep both in sync.

CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- Identity & access ------------------------------------------------------------
-- staff list of an outlet; revoke all sessions when an outlet closes
CREATE INDEX ix_users_outlet_id ON users (outlet_id);
-- revoke all tokens of a user; purge expired tokens
CREATE INDEX ix_user_tokens_user_id ON user_tokens (user_id);
CREATE INDEX ix_user_tokens_expires_at ON user_tokens (expires_at);
-- "which roles grant permission X" / permission catalog screens
CREATE INDEX ix_role_permissions_permission_id ON role_permissions (permission_id);
-- users holding a role; FK check when a role is deleted (blocked while assigned)
CREATE INDEX ix_user_roles_role_id ON user_roles (role_id);

-- Catalog ------------------------------------------------------------------------
-- HQ product list filters
CREATE INDEX ix_products_status_category ON products (status, category);
-- POS / HQ search by part of the name or SKU (ILIKE '%tee%')
CREATE INDEX ix_products_name_trgm ON products USING gin (name gin_trgm_ops);
CREATE INDEX ix_products_sku_trgm ON products USING gin (sku gin_trgm_ops);
-- outlets that carry a product (assignment grid, FK checks from products)
CREATE INDEX ix_outlet_products_product_id ON outlet_products (product_id);

-- Store operations ---------------------------------------------------------------
-- sales list per outlet, newest first, with date-range filters; daily summary recompute
CREATE INDEX ix_sales_outlet_created_at ON sales (outlet_id, created_at DESC);
-- "top products" fallback queries and FK checks from products
CREATE INDEX ix_sale_items_product_id ON sale_items (product_id);

-- Audit & reporting --------------------------------------------------------------
-- outlet audit screen and HQ audit screen filtered by event type, newest first
CREATE INDEX ix_audit_logs_outlet_created_at ON audit_logs (outlet_id, created_at DESC);
CREATE INDEX ix_audit_logs_event_type_created_at ON audit_logs (event_type, created_at DESC);
CREATE INDEX ix_audit_logs_entity ON audit_logs (entity_type, entity_id);
-- HQ cross-outlet reports over a date range (PK already covers per-outlet ranges)
CREATE INDEX ix_outlet_daily_product_sales_sales_date ON outlet_daily_product_sales (sales_date);

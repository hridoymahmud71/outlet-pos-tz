-- =============================================================================
-- OutletPOS — database schema (PostgreSQL 16)
-- Tables, columns and correctness constraints (PK, FK, UNIQUE, CHECK).
-- Performance indexes live in indexing.sql (run after this file).
--
-- Conventions
--   * ids: BIGINT GENERATED ALWAYS AS IDENTITY
--   * money: NUMERIC(12,2) (service layer computes in integer cents)
--   * timestamps: TIMESTAMPTZ, UTC; updated_at maintained by the application (Sequelize)
--   * slugs: lowercase words joined by '-', unique, used in URLs; never changed on rename
--   * enumerations: VARCHAR + CHECK (easier to evolve than CREATE TYPE)
--   * no hard/soft delete for outlets and products: lifecycle status instead,
--     FKs default to RESTRICT so history always stays joinable
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- Organisation
-- -----------------------------------------------------------------------------
CREATE TABLE outlets (
  id                 BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  slug               VARCHAR(80)  NOT NULL,
  code               VARCHAR(10)  NOT NULL,
  name               VARCHAR(120) NOT NULL,
  status             VARCHAR(20)  NOT NULL DEFAULT 'UPCOMING',
  status_changed_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
  created_at         TIMESTAMPTZ  NOT NULL DEFAULT now(),
  updated_at         TIMESTAMPTZ  NOT NULL DEFAULT now(),
  CONSTRAINT uq_outlets_slug UNIQUE (slug),
  CONSTRAINT uq_outlets_code UNIQUE (code),
  CONSTRAINT ck_outlets_slug_format CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  CONSTRAINT ck_outlets_code_format CHECK (code ~ '^[A-Z0-9]{2,10}$'),
  CONSTRAINT ck_outlets_status CHECK (status IN ('UPCOMING', 'ACTIVE', 'TEMPORARILY_CLOSED', 'CLOSED'))
);
-- Two stores can never share a name, ignoring upper/lower case.
CREATE UNIQUE INDEX uq_outlets_name_lower ON outlets (lower(name));

-- -----------------------------------------------------------------------------
-- Identity & access
-- -----------------------------------------------------------------------------
CREATE TABLE users (
  id             BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  outlet_id      BIGINT       NULL,               -- NULL = HQ user
  name           VARCHAR(120) NOT NULL,
  username       VARCHAR(60)  NOT NULL,
  email          VARCHAR(254) NOT NULL,
  password_hash  VARCHAR(255) NOT NULL,
  is_active      BOOLEAN      NOT NULL DEFAULT TRUE,
  last_login_at  TIMESTAMPTZ  NULL,
  created_at     TIMESTAMPTZ  NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ  NOT NULL DEFAULT now(),
  CONSTRAINT fk_users_outlet FOREIGN KEY (outlet_id) REFERENCES outlets (id),
  CONSTRAINT uq_users_email UNIQUE (email),
  CONSTRAINT uq_users_username UNIQUE (username),
  CONSTRAINT ck_users_email_lowercase CHECK (email = lower(email)),
  CONSTRAINT ck_users_username_format CHECK (username ~ '^[a-z0-9]+(-[a-z0-9]+)*$')
);

CREATE TABLE user_tokens (
  id          UUID        PRIMARY KEY,             -- JWT jti
  user_id     BIGINT      NOT NULL,
  token_hash  CHAR(64)    NOT NULL,                -- sha256(jti + secret), hex
  expires_at  TIMESTAMPTZ NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT fk_user_tokens_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE TABLE permissions (
  id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  code         VARCHAR(60)  NOT NULL,
  scope        VARCHAR(10)  NOT NULL,
  description  VARCHAR(255) NOT NULL,
  CONSTRAINT uq_permissions_code UNIQUE (code),
  CONSTRAINT ck_permissions_code_format CHECK (code ~ '^[a-z]+(\.[a-z_]+)+$'),
  CONSTRAINT ck_permissions_scope CHECK (scope IN ('HQ', 'OUTLET'))
);

CREATE TABLE roles (
  id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  outlet_id   BIGINT      NULL,                    -- NULL = HQ role
  scope       VARCHAR(10) NOT NULL,
  name        VARCHAR(80) NOT NULL,
  slug        VARCHAR(80) NOT NULL,
  is_system   BOOLEAN     NOT NULL DEFAULT FALSE,  -- Super Admin / Outlet Manager: not editable by managers
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT fk_roles_outlet FOREIGN KEY (outlet_id) REFERENCES outlets (id),
  -- one slug per outlet; NULLS NOT DISTINCT makes HQ roles (outlet_id NULL) unique among themselves too
  CONSTRAINT uq_roles_outlet_slug UNIQUE NULLS NOT DISTINCT (outlet_id, slug),
  CONSTRAINT ck_roles_scope CHECK (scope IN ('HQ', 'OUTLET')),
  CONSTRAINT ck_roles_scope_outlet CHECK (
    (scope = 'HQ' AND outlet_id IS NULL) OR (scope = 'OUTLET' AND outlet_id IS NOT NULL)
  ),
  CONSTRAINT ck_roles_slug_format CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$')
);

CREATE TABLE role_permissions (
  role_id        BIGINT NOT NULL,
  permission_id  BIGINT NOT NULL,
  CONSTRAINT pk_role_permissions PRIMARY KEY (role_id, permission_id),
  CONSTRAINT fk_role_permissions_role FOREIGN KEY (role_id) REFERENCES roles (id) ON DELETE CASCADE,
  CONSTRAINT fk_role_permissions_permission FOREIGN KEY (permission_id) REFERENCES permissions (id)
);

CREATE TABLE user_roles (
  user_id      BIGINT      NOT NULL,
  role_id      BIGINT      NOT NULL,
  assigned_by  BIGINT      NULL,
  assigned_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT pk_user_roles PRIMARY KEY (user_id, role_id),
  CONSTRAINT fk_user_roles_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  -- RESTRICT: a role cannot be deleted while it is still assigned to someone
  CONSTRAINT fk_user_roles_role FOREIGN KEY (role_id) REFERENCES roles (id),
  CONSTRAINT fk_user_roles_assigned_by FOREIGN KEY (assigned_by) REFERENCES users (id)
);

-- -----------------------------------------------------------------------------
-- Catalog
-- -----------------------------------------------------------------------------
CREATE TABLE products (
  id                 BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  slug               VARCHAR(120)  NOT NULL,
  sku                VARCHAR(40)   NOT NULL,
  barcode            VARCHAR(40)   NULL,
  name               VARCHAR(160)  NOT NULL,
  category           VARCHAR(60)   NOT NULL,
  description        TEXT          NULL,
  base_price         NUMERIC(12,2) NOT NULL,
  status             VARCHAR(20)   NOT NULL DEFAULT 'UPCOMING',
  status_changed_at  TIMESTAMPTZ   NOT NULL DEFAULT now(),
  created_at         TIMESTAMPTZ   NOT NULL DEFAULT now(),
  updated_at         TIMESTAMPTZ   NOT NULL DEFAULT now(),
  CONSTRAINT uq_products_slug UNIQUE (slug),
  CONSTRAINT uq_products_sku UNIQUE (sku),
  CONSTRAINT uq_products_barcode UNIQUE (barcode),          -- many NULLs allowed
  CONSTRAINT ck_products_slug_format CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  CONSTRAINT ck_products_base_price CHECK (base_price >= 0),
  CONSTRAINT ck_products_status CHECK (status IN ('UPCOMING', 'ACTIVE', 'INACTIVE', 'DISCONTINUED'))
);

CREATE TABLE outlet_products (
  outlet_id       BIGINT        NOT NULL,
  product_id      BIGINT        NOT NULL,
  price_override  NUMERIC(12,2) NULL,              -- NULL = use products.base_price
  is_active       BOOLEAN       NOT NULL DEFAULT TRUE,  -- per-outlet listing switch
  assigned_at     TIMESTAMPTZ   NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ   NOT NULL DEFAULT now(),
  CONSTRAINT pk_outlet_products PRIMARY KEY (outlet_id, product_id),
  CONSTRAINT fk_outlet_products_outlet FOREIGN KEY (outlet_id) REFERENCES outlets (id),
  CONSTRAINT fk_outlet_products_product FOREIGN KEY (product_id) REFERENCES products (id),
  CONSTRAINT ck_outlet_products_price_override CHECK (price_override IS NULL OR price_override >= 0)
);

-- -----------------------------------------------------------------------------
-- Store operations
-- -----------------------------------------------------------------------------
-- Updated on every sale: fillfactor 80 leaves room in each page for HOT updates.
CREATE TABLE outlet_inventory (
  outlet_id            BIGINT      NOT NULL,
  product_id           BIGINT      NOT NULL,
  quantity             INTEGER     NOT NULL DEFAULT 0,
  low_stock_threshold  INTEGER     NOT NULL DEFAULT 5,
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT pk_outlet_inventory PRIMARY KEY (outlet_id, product_id),
  -- stock can only exist for a product assigned to that outlet
  CONSTRAINT fk_outlet_inventory_assignment FOREIGN KEY (outlet_id, product_id)
    REFERENCES outlet_products (outlet_id, product_id),
  CONSTRAINT ck_outlet_inventory_quantity CHECK (quantity >= 0),
  CONSTRAINT ck_outlet_inventory_threshold CHECK (low_stock_threshold >= 0)
) WITH (fillfactor = 80);

-- One row per outlet; the row lock serialises receipt numbering per outlet only.
CREATE TABLE outlet_receipt_counters (
  outlet_id    BIGINT      PRIMARY KEY,
  last_number  BIGINT      NOT NULL DEFAULT 0,
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT fk_outlet_receipt_counters_outlet FOREIGN KEY (outlet_id) REFERENCES outlets (id),
  CONSTRAINT ck_outlet_receipt_counters_last_number CHECK (last_number >= 0)
) WITH (fillfactor = 80);

CREATE TABLE sales (
  id               BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  outlet_id        BIGINT        NOT NULL,
  receipt_no       BIGINT        NOT NULL,
  receipt_code     VARCHAR(30)   NOT NULL,          -- e.g. GUL-000042
  total_amount     NUMERIC(12,2) NOT NULL,
  payment_method   VARCHAR(10)   NOT NULL,
  status           VARCHAR(10)   NOT NULL DEFAULT 'COMPLETED',
  idempotency_key  UUID          NOT NULL,
  request_hash     CHAR(64)      NOT NULL,          -- sha256 of the normalised request body
  created_by       BIGINT        NOT NULL,
  created_at       TIMESTAMPTZ   NOT NULL DEFAULT now(),
  voided_at        TIMESTAMPTZ   NULL,
  voided_by        BIGINT        NULL,
  void_reason      VARCHAR(255)  NULL,
  CONSTRAINT fk_sales_outlet FOREIGN KEY (outlet_id) REFERENCES outlets (id),
  CONSTRAINT fk_sales_created_by FOREIGN KEY (created_by) REFERENCES users (id),
  CONSTRAINT fk_sales_voided_by FOREIGN KEY (voided_by) REFERENCES users (id),
  CONSTRAINT uq_sales_outlet_receipt_no UNIQUE (outlet_id, receipt_no),
  CONSTRAINT uq_sales_outlet_idempotency_key UNIQUE (outlet_id, idempotency_key),
  CONSTRAINT uq_sales_receipt_code UNIQUE (receipt_code),
  CONSTRAINT ck_sales_receipt_no CHECK (receipt_no > 0),
  CONSTRAINT ck_sales_total_amount CHECK (total_amount >= 0),
  CONSTRAINT ck_sales_payment_method CHECK (payment_method IN ('CASH', 'CARD')),
  CONSTRAINT ck_sales_status CHECK (status IN ('COMPLETED', 'VOIDED')),
  CONSTRAINT ck_sales_void_fields CHECK (
    (status = 'COMPLETED' AND voided_at IS NULL AND voided_by IS NULL AND void_reason IS NULL)
    OR (status = 'VOIDED' AND voided_at IS NOT NULL AND voided_by IS NOT NULL AND void_reason IS NOT NULL)
  )
);

CREATE TABLE sale_items (
  id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  sale_id     BIGINT        NOT NULL,
  product_id  BIGINT        NOT NULL,
  quantity    INTEGER       NOT NULL,
  unit_price  NUMERIC(12,2) NOT NULL,              -- price charged at sale time (snapshot)
  line_total  NUMERIC(12,2) NOT NULL,
  CONSTRAINT fk_sale_items_sale FOREIGN KEY (sale_id) REFERENCES sales (id) ON DELETE CASCADE,
  CONSTRAINT fk_sale_items_product FOREIGN KEY (product_id) REFERENCES products (id),
  CONSTRAINT uq_sale_items_sale_product UNIQUE (sale_id, product_id),  -- duplicate lines are merged
  CONSTRAINT ck_sale_items_quantity CHECK (quantity > 0),
  CONSTRAINT ck_sale_items_unit_price CHECK (unit_price >= 0),
  CONSTRAINT ck_sale_items_line_total CHECK (line_total = unit_price * quantity)
);

-- -----------------------------------------------------------------------------
-- Audit & reporting (fed by domain events after commit)
-- -----------------------------------------------------------------------------
CREATE TABLE audit_logs (
  id             BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  event_id       UUID        NOT NULL,
  event_type     VARCHAR(60) NOT NULL,
  actor_user_id  BIGINT      NULL,                 -- NULL = system
  outlet_id      BIGINT      NULL,                 -- NULL = HQ-level event
  entity_type    VARCHAR(40) NOT NULL,
  entity_id      VARCHAR(80) NOT NULL,
  payload        JSONB       NOT NULL DEFAULT '{}'::jsonb,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT fk_audit_logs_actor FOREIGN KEY (actor_user_id) REFERENCES users (id),
  CONSTRAINT fk_audit_logs_outlet FOREIGN KEY (outlet_id) REFERENCES outlets (id),
  CONSTRAINT uq_audit_logs_event_id UNIQUE (event_id)  -- an event is recorded at most once
);

-- Read model for reports: one row per outlet x business day x product (COMPLETED sales only).
CREATE TABLE outlet_daily_product_sales (
  outlet_id   BIGINT        NOT NULL,
  sales_date  DATE          NOT NULL,              -- business day in BUSINESS_TZ
  product_id  BIGINT        NOT NULL,
  quantity    INTEGER       NOT NULL,
  revenue     NUMERIC(14,2) NOT NULL,
  updated_at  TIMESTAMPTZ   NOT NULL DEFAULT now(),
  CONSTRAINT pk_outlet_daily_product_sales PRIMARY KEY (outlet_id, sales_date, product_id),
  CONSTRAINT fk_outlet_daily_product_sales_outlet FOREIGN KEY (outlet_id) REFERENCES outlets (id),
  CONSTRAINT fk_outlet_daily_product_sales_product FOREIGN KEY (product_id) REFERENCES products (id),
  CONSTRAINT ck_outlet_daily_product_sales_quantity CHECK (quantity >= 0),
  CONSTRAINT ck_outlet_daily_product_sales_revenue CHECK (revenue >= 0)
);

COMMIT;

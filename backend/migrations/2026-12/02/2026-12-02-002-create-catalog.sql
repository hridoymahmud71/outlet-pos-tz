-- Generated from schema-design/schema.sql. Keep both in sync.
-- Runs inside a transaction (see src/db/migrator.ts).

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

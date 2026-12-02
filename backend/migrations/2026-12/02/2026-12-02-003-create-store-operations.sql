-- Generated from schema-design/schema.sql. Keep both in sync.
-- Runs inside a transaction (see src/db/migrator.ts).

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

-- Generated from schema-design/schema.sql. Keep both in sync.
-- Runs inside a transaction (see src/db/migrator.ts).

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

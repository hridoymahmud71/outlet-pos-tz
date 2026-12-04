# OutletPOS — Schema Design

Database design for **OutletPOS**, a multi-outlet clothing retail POS. HQ manages the master catalog and the outlets; each outlet has its own prices, stock and sales.

**ERD (public):** https://dbdiagram.io/d/6b0fc4136693da12cf1c8434

PostgreSQL 16 · 15 tables · tested by loading both SQL files into a throwaway Postgres and trying invalid data against the constraints.

## Files

| File | What it contains |
|---|---|
| [`schema.sql`](./schema.sql) | All tables with primary keys, foreign keys, unique and CHECK constraints. Correctness rules live here. |
| [`indexing.sql`](./indexing.sql) | Performance indexes, each commented with the query it serves. Run after `schema.sql`. |
| [`schema.md`](./schema.md) | Reference for every table and column: type, nullability, default and meaning. |
| [`dbdiagram.dbml`](./dbdiagram.dbml) | Same schema in DBML. Paste it into [dbdiagram.io](https://dbdiagram.io) to view or edit the diagram. |

## Apply it

```bash
createdb db_techzu_test
psql -d db_techzu_test -v ON_ERROR_STOP=1 -f schema.sql
psql -d db_techzu_test -v ON_ERROR_STOP=1 -f indexing.sql
```
In the application, the same DDL is applied through versioned Umzug migrations in [`backend/migrations/`](../backend/migrations) (`npm run migrate:up`); migrations 001–005 are generated from these files and verified to produce an identical schema.

## Tables by area

| Area | Tables |
|---|---|
| Organisation | `outlets` |
| Identity & access | `users`, `user_tokens`, `permissions`, `roles`, `role_permissions`, `user_roles` |
| Catalog | `products`, `outlet_products` |
| Store operations | `outlet_inventory`, `outlet_receipt_counters`, `sales`, `sale_items` |
| Audit & reporting | `audit_logs`, `outlet_daily_product_sales` |

## Key design decisions

**Rules the database enforces itself**, so they hold even if application code has a bug:
- **Stock never goes negative:** `CHECK (quantity >= 0)` on `outlet_inventory`.
- **Stock only for carried products:** `outlet_inventory` has a composite foreign key to `outlet_products`, so an outlet can only hold stock for products assigned to it.
- **Receipt numbers never repeat within an outlet:** `UNIQUE (outlet_id, receipt_no)` on `sales`.
- **A retried checkout can't create a second sale:** `UNIQUE (outlet_id, idempotency_key)` on `sales`.
- **Correct line totals:** `CHECK (line_total = unit_price * quantity)` on `sale_items`.
- **Consistent voids:** a sale is `VOIDED` exactly when its void time, user and reason are all filled.
- **Valid slugs:** URL slugs must be lowercase words joined by `-`.

**Concurrency-safe sales**
- `outlet_receipt_counters` has one row per outlet. Incrementing it inside the sale transaction locks only that outlet's row, which gives a gap-free sequence: a rollback gives the number back.
- Stock is decremented with a conditional update (`... WHERE quantity >= :qty`). If two tills race for the last item, the second waits, re-checks against the new value, and fails cleanly.
- Both hot tables use `fillfactor = 80`, so their frequent updates stay in the same page (HOT updates).

**Nothing is deleted**
- Outlets (`UPCOMING → ACTIVE ⇄ TEMPORARILY_CLOSED → CLOSED`) and products (`UPCOMING → ACTIVE ⇄ INACTIVE → DISCONTINUED`) move through a status lifecycle instead.
- Foreign keys default to `RESTRICT`, so old sales, reports and audit entries always point to real rows.

**Prices are copied at sale time**
- `sale_items.unit_price` stores the price actually charged, so a later change to a base price or outlet override never rewrites history.
- Effective price = `outlet_products.price_override` if set, otherwise `products.base_price`.

**Scoped roles and permissions (RBAC)**
- `permissions` is a fixed, seeded catalog.
- `roles` are either HQ-wide (`outlet_id` NULL) or belong to one outlet.
- `UNIQUE NULLS NOT DISTINCT (outlet_id, slug)` lets every outlet have its own `cashier` while keeping HQ role slugs unique.
- A role can't be deleted while it's assigned, because `user_roles.role_id` uses `RESTRICT`.

**Fast reports**
- `outlet_daily_product_sales` is a read model with one row per outlet, business day and product, kept current by event listeners.
- Revenue and top-5 reports read this small table instead of scanning every sale item.

**Indexing**
- Every index matches a known query.
- Primary-key and unique indexes double as lookups on their leading column.
- `quantity` and `last_number` are deliberately **not** indexed, so updates on every sale stay cheap.

## Keeping the public diagram in sync

`dbdiagram.dbml` is the source for the public ERD. After changing the schema, update `schema.sql` / `indexing.sql`, `schema.md` and `dbdiagram.dbml`, then paste `dbdiagram.dbml` into dbdiagram.io again so the public link shows the change.

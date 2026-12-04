# OutletPOS — Schema Reference

PostgreSQL 16 · 15 tables · tables and columns with what each one is for.
SQL source: [`schema.sql`](./schema.sql) (tables + constraints) and [`indexing.sql`](./indexing.sql) (performance indexes).
**ERD (public):** [https://dbdiagram.io/d/6b0fc4136693da12cf1c8434](https://dbdiagram.io/d/6b0fc4136693da12cf1c8434) · source: [`dbdiagram.dbml`](./dbdiagram.dbml) (paste into dbdiagram.io).

## Conventions

| Topic | Rule |
|---|---|
| Ids | `BIGINT GENERATED ALWAYS AS IDENTITY`. Used internally and in foreign keys. |
| Slugs | Lowercase words joined by `-` (`basic-tee-m-black`), unique, used in URLs. Generated from the name; renaming doesn't change it. |
| Money | `NUMERIC(12,2)`; the application calculates in integer cents. |
| Time | `TIMESTAMPTZ` stored in UTC; `updated_at` is set by the application. |
| Fixed value lists | `VARCHAR` + `CHECK (... IN (...))` instead of Postgres enum types, so values are easy to add later. |
| Deleting | Outlets and products are never deleted. They move through a **status** lifecycle, so history (sales, reports, audit) always stays readable. |

---

## Organisation

### `outlets`
A store in the chain. HQ creates it; it then moves through its lifecycle.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| id | bigint | no | identity | Internal id. |
| slug | varchar(80) | no | | URL name, e.g. `gulshan`. Unique. |
| code | varchar(10) | no | | Short uppercase code used as the receipt prefix (`GUL-000042`). Unique. |
| name | varchar(120) | no | | Display name. Unique, ignoring upper/lower case (`uq_outlets_name_lower`). |
| status | varchar(20) | no | `UPCOMING` | `UPCOMING` (being set up, no sales) · `ACTIVE` (open) · `TEMPORARILY_CLOSED` (staff read-only, no sales) · `CLOSED` (final; staff logins blocked, history kept). |
| status_changed_at | timestamptz | no | now() | When the status last changed. |
| created_at / updated_at | timestamptz | no | now() | Record timestamps. |

---

## Identity & access

### `users`
Everyone who logs in: HQ staff and outlet staff.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| id | bigint | no | identity | Internal id. |
| outlet_id | bigint | **yes** | | Home outlet. **NULL means HQ user.** A user belongs to at most one outlet. |
| name | varchar(120) | no | | Full name. |
| username | varchar(60) | no | | Unique slug-style handle used in URLs (`/outlet/gulshan/staff/karim`). |
| email | varchar(254) | no | | Login identifier. Unique, stored lowercase. |
| password_hash | varchar(255) | no | | bcrypt or argon2 hash; never the password. |
| is_active | boolean | no | true | Deactivated users can't log in. |
| last_login_at | timestamptz | yes | | Last successful login. |
| created_at / updated_at | timestamptz | no | now() | Record timestamps. |

### `user_tokens`
One row per issued login token, so logout and "log everyone out of a closed outlet" work server-side.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| id | uuid | no | | The token's `jti` (JWT id). |
| user_id | bigint | no | | Owner of the token. |
| token_hash | char(64) | no | | SHA-256 of `jti + secret`, compared on every request. |
| expires_at | timestamptz | no | | After this the token is invalid and the row can be purged. |
| created_at | timestamptz | no | now() | Login time. |

### `permissions`
The fixed catalog of actions the system knows. Seeded by migration; there's no API to create permissions.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| id | bigint | no | identity | Internal id. |
| code | varchar(60) | no | | Dotted code checked in code, e.g. `pos.sell`, `catalog.manage`. Unique. |
| scope | varchar(10) | no | | `HQ` (company-wide actions) or `OUTLET` (actions inside one store). |
| description | varchar(255) | no | | Human-readable meaning, shown in the role editor. |

Seeded codes:
- **HQ:** `hq.users.manage`, `hq.roles.manage`, `outlets.manage`, `catalog.manage`, `catalog.assign`, `reports.view_all`, `audit.view_all`, `outlets.access` (work inside any outlet without being a member: an HQ user whose only grounds for an outlet action are outlet permissions also needs it; Super Admin holds it from migration `2026-12-03-001`).
- **OUTLET:** `outlet.users.manage`, `outlet.roles.manage`, `pos.sell`, `sales.view`, `sales.void`, `catalog.view`, `inventory.view`, `inventory.manage`, `outlet.reports.view`, `outlet.audit.view`.

### `roles`
A named bundle of permissions. HQ roles are company-wide; outlet roles belong to one store and are created by its manager (e.g. "Cashier" at Gulshan, "Salesman" at Dhanmondi).

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| id | bigint | no | identity | Internal id. |
| outlet_id | bigint | **yes** | | Owning outlet. **NULL for HQ roles**, required for outlet roles. |
| scope | varchar(10) | no | | `HQ` or `OUTLET`; must match whether `outlet_id` is set. |
| name | varchar(80) | no | | Display name. |
| slug | varchar(80) | no | | URL name. Unique **within its outlet**, so every outlet can have its own `cashier`; HQ role slugs are unique among HQ roles. |
| is_system | boolean | no | false | System roles ("Super Admin", and the "Outlet Manager" auto-created per outlet) can't be edited or assigned by outlet managers. |
| created_at / updated_at | timestamptz | no | now() | Record timestamps. |

### `role_permissions`
Which permissions a role grants (many-to-many).

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| role_id | bigint | no | | The role. |
| permission_id | bigint | no | | A permission it grants. Outlet roles may only hold `OUTLET` permissions, and managers may only grant permissions they hold themselves (checked by the service). |

### `user_roles`
Which roles a user has (many-to-many). A user only gets roles from their own scope (checked by the service).

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| user_id | bigint | no | | The user. |
| role_id | bigint | no | | The role. While any row points to a role, that role can't be deleted. |
| assigned_by | bigint | yes | | Who granted it. |
| assigned_at | timestamptz | no | now() | When it was granted. |

---

## Catalog

### `products`
HQ's master catalog. Each product is one sellable unit, e.g. "Basic Tee M Black".

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| id | bigint | no | identity | Internal id. |
| slug | varchar(120) | no | | URL name. Unique. |
| sku | varchar(40) | no | | Stock-keeping unit code. Unique. |
| barcode | varchar(40) | yes | | Scanner code; unique when present. |
| name | varchar(160) | no | | Display name. |
| category | varchar(60) | no | | Grouping for POS tabs and filters (e.g. `T-Shirts`). |
| description | text | yes | | Optional details. |
| base_price | numeric(12,2) | no | | Default price, ≥ 0. Outlets may override it. |
| status | varchar(20) | no | `UPCOMING` | `UPCOMING` (assignable, stock can be loaded, not sellable) · `ACTIVE` (sellable) · `INACTIVE` (temporarily hidden) · `DISCONTINUED` (final; **clearance**: sellable only while an outlet still has stock, never restocked). |
| status_changed_at | timestamptz | no | now() | When the status last changed. |
| created_at / updated_at | timestamptz | no | now() | Record timestamps. |

### `outlet_products`
Which products an outlet carries, and at what price. One row per outlet + product.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| outlet_id | bigint | no | | The outlet. |
| product_id | bigint | no | | The product. |
| price_override | numeric(12,2) | yes | | Outlet-specific price, ≥ 0. **NULL means use `base_price`.** |
| is_active | boolean | no | true | Per-outlet listing switch (hide one product in one store only). |
| assigned_at / updated_at | timestamptz | no | now() | Record timestamps. |

**Effective price** = `price_override` if set, otherwise `base_price`.
**Sellable** = outlet `ACTIVE`, listing active, and product `ACTIVE` (or `DISCONTINUED` with stock left).

---

## Store operations

### `outlet_inventory`
Stock of each assigned product at each outlet. Stock can only exist for a product assigned to that outlet.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| outlet_id | bigint | no | | The outlet. |
| product_id | bigint | no | | The product. |
| quantity | integer | no | 0 | Units on hand. **Can never go below 0** (CHECK). Sales decrement it with `... WHERE quantity >= :qty`. |
| low_stock_threshold | integer | no | 5 | When stock drops to this level or below, a `inventory.low_stock` event fires (once per crossing). |
| updated_at | timestamptz | no | now() | Last change. |

Storage: `fillfactor = 80`, so frequent updates stay in the same page (HOT updates).

### `outlet_receipt_counters`
The last receipt number issued per outlet. Its row lock gives each outlet a gap-free, duplicate-free sequence.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| outlet_id | bigint | no | | The outlet (one row each, created with the outlet). |
| last_number | bigint | no | 0 | Incremented inside the sale transaction (`+ 1 RETURNING`); a rollback gives the number back. |
| updated_at | timestamptz | no | now() | Last change. |

Storage: `fillfactor = 80` (updated on every sale).

### `sales`
One row per completed checkout. Created only after payment has been collected.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| id | bigint | no | identity | Internal id. |
| outlet_id | bigint | no | | Where the sale happened. |
| receipt_no | bigint | no | | Sequential number within the outlet (1, 2, 3…). Unique per outlet. |
| receipt_code | varchar(30) | no | | Printed receipt id: outlet code + padded number, e.g. `GUL-000042`. Unique. |
| total_amount | numeric(12,2) | no | | Sum of line totals, ≥ 0. |
| payment_method | varchar(10) | no | | `CASH` or `CARD`. |
| status | varchar(10) | no | `COMPLETED` | `COMPLETED` or `VOIDED`. Reports count completed sales only. |
| idempotency_key | uuid | no | | Sent by the POS per checkout; a retry with the same key returns the original sale instead of creating another. Unique per outlet. |
| request_hash | char(64) | no | | SHA-256 of the normalised request, to detect a key reused for a different cart. |
| created_by | bigint | no | | Cashier who made the sale. |
| created_at | timestamptz | no | now() | Sale time. |
| voided_at | timestamptz | yes | | When it was voided. |
| voided_by | bigint | yes | | Who voided it. |
| void_reason | varchar(255) | yes | | Why it was voided. |

The three void columns are all filled when `status = 'VOIDED'` and all empty otherwise (CHECK). A voided receipt number is never reused.

### `sale_items`
The lines of a sale. Prices are copied at sale time, so later price changes don't alter history.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| id | bigint | no | identity | Internal id. |
| sale_id | bigint | no | | The sale. |
| product_id | bigint | no | | The product sold. One line per product per sale (duplicates are merged). |
| quantity | integer | no | | Units, > 0. |
| unit_price | numeric(12,2) | no | | Effective price charged, ≥ 0. |
| line_total | numeric(12,2) | no | | Must equal `unit_price × quantity` (CHECK). |

---

## Audit & reporting

### `audit_logs`
Append-only history of everything that happened, written by an event listener after each change commits.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| id | bigint | no | identity | Internal id. |
| event_id | uuid | no | | Id of the domain event. Unique, so an event is never logged twice. |
| event_type | varchar(60) | no | | e.g. `sale.completed`, `outlet.manager_assigned`, `role.permissions_changed`. |
| actor_user_id | bigint | yes | | Who caused it; NULL for system actions. |
| outlet_id | bigint | yes | | Outlet concerned; NULL for HQ-level events. |
| entity_type | varchar(40) | no | | Kind of record affected, e.g. `sale`, `product`, `role`. |
| entity_id | varchar(80) | no | | Its identifier (receipt code, slug or id). |
| payload | jsonb | no | `{}` | Event details. |
| created_at | timestamptz | no | now() | When it was recorded. |

### `outlet_daily_product_sales`
Pre-summarised sales used by all reports: one row per outlet × business day × product. It's kept current by the `sale.completed` / `sale.voided` listeners, which recalculate the affected day, and it can be rebuilt with `reports:rebuild`.

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| outlet_id | bigint | no | | The outlet. |
| sales_date | date | no | | Business day, using the `BUSINESS_TZ` time zone. |
| product_id | bigint | no | | The product. |
| quantity | integer | no | | Units sold that day (completed sales only), ≥ 0. |
| revenue | numeric(14,2) | no | | Revenue from those units, ≥ 0. |
| updated_at | timestamptz | no | now() | Last recalculation. |

- **Revenue by outlet** = `SUM(revenue)` per outlet over a date range.
- **Top 5 products per outlet** = `SUM(quantity)` per product, ranked within each outlet.

---

## Indexes at a glance
Defined in [`indexing.sql`](./indexing.sql). Primary keys and unique constraints are indexes already and aren't repeated there.

| Index | Serves |
|---|---|
| `users (outlet_id)` | staff list per outlet; logging out a closed outlet's staff |
| `user_tokens (user_id)`, `(expires_at)` | revoking a user's sessions; purging expired tokens |
| `role_permissions (permission_id)`, `user_roles (role_id)` | role editor lookups; blocking deletion of assigned roles |
| `products (status, category)` | HQ product list filters |
| `products` trigram on `name`, `sku` | POS and HQ search by part of a name or SKU |
| `outlet_products (product_id)` | which outlets carry a product |
| `sales (outlet_id, created_at DESC)` | sales list per outlet, newest first; date filters; summary recalculation |
| `sale_items (product_id)` | product sales lookups |
| `audit_logs (outlet_id, created_at DESC)`, `(event_type, created_at DESC)`, `(entity_type, entity_id)` | audit screens and filters |
| `outlet_daily_product_sales (sales_date)` | HQ reports across all outlets for a date range |

`outlet_inventory.quantity` and `outlet_receipt_counters.last_number` are **deliberately not indexed**. They change on every sale, and an index on them would prevent HOT updates.

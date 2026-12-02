# OutletPOS — Current Implementation Plan

How the business rules in [`business-logic.md`](./business-logic.md) are built. Schema: [`../schema-design/`](../schema-design) ([public ERD](https://dbdiagram.io/d/6b0fc4136693da12cf1c8434)). Scaling, microservices and offline strategy: [`../future-plan/future-plan.md`](../future-plan/future-plan.md).

## 1. Stack & repository
| Part | Choice |
|---|---|
| Database | PostgreSQL 16+ · 15 tables · versioned raw-SQL migrations (Umzug) |
| Backend | Node.js · Express 4 · TypeScript 5.9 · Sequelize 6 · yup · http-errors |
| Frontend | React 19 · TypeScript · Vite 6 · TanStack Router + Query · Redux Toolkit · Tailwind v4 + Sera UI |
| Tests | Jest + ts-jest + supertest against a real Postgres (backend) · Vitest + Testing Library + MSW + Playwright end-to-end (frontend) |
| Delivery | Dockerfiles + docker-compose · free-tier deploy (Render / Vercel / Neon) from one monorepo |

```
outlet-pos/
├── backend/          API
├── frontend/         web app (HQ console + Outlet console)
├── schema-design/    schema.sql · indexing.sql · schema.md · dbdiagram.dbml
├── business-logic/   business rules + this plan
├── future-plan/      scaling, microservices, offline strategy → docs/ARCHITECTURE.md
└── README.md
```

## 2. Backend architecture
**Modular layered design.** Each module has the same files:
```
src/modules/<module>/  <m>.route.ts  <m>.controller.ts  <m>.service.ts  <m>.repository.ts
                       <m>.validation.ts  <m>.types.ts  <m>.events.ts  <m>.listeners.ts
modules: auth · users · roles · outlets · products · outletProducts · inventory · sales · reports · audit · stream
```
**What each layer does:**
- **Routes:** one line per endpoint.
- **Controllers:** read the request and send the response. No try/catch; errors go to one global error handler.
- **Services:** business rules.
- **Repositories:** the only layer that touches the database.
- **Models:** kept central in `src/models/`, because relations cross modules.

**Cross-cutting concerns as method decorators**, applied top to bottom:
```ts
@Authenticated()                        // token + session check, loads user & permissions
@RequirePermission(PERMISSION.POS_SELL) // RBAC
@OutletScope()                          // :outletSlug must be the user's outlet (HQ may access any)
@ValidateParams(outletParamSchema)      // yup
@ValidateRequest(createSaleSchema)      // yup
async create(req, res) { … }
```

**Consistency rules**
- Every response uses one envelope: `{ status, message, data?, meta? }`; errors are `{ status, message, errors? }`. JSON fields are snake_case.
- Pagination uses `page`, `limit`, `search`, `sort_by_key`, `sort_by_value`, and lists return `meta: { currentPage, totalPages, totalItems }`.
- Environment variables are checked at startup; the API refuses to start if one is missing or invalid.
- Security headers (helmet), a CORS allow-list and rate limiting on login.
- Auth uses a JWT (HS256) holding only the user id, outlet and a session id. Sessions are stored server-side, so logout and forced logout work.
- Permissions are loaded per request, cached, and the cache is cleared by role/permission events.

## 3. API (`/api/v1`)
Interactive docs: Swagger UI at `/api-docs` (spec at `/api-docs.json`), hand-written YAML per module, updated with every endpoint.

| Area | Endpoints | Permission |
|---|---|---|
| Health | `GET /health` | public |
| Auth | `POST /auth/login` · `POST /auth/logout` · `GET /auth/me` · `POST /auth/stream-ticket` | public / logged in |
| HQ roles | `GET /permissions` · `GET, POST /hq/roles` · `PATCH, DELETE /hq/roles/:roleSlug` | hq.roles.manage |
| Outlet roles | `GET, POST /outlets/:outletSlug/roles` · `PATCH, DELETE …/roles/:roleSlug` | outlet.roles.manage |
| HQ users | `GET, POST /hq/users` · `PATCH /hq/users/:username` · `PUT …/:username/roles` | hq.users.manage |
| Outlet staff | `GET, POST /outlets/:outletSlug/users` · `PATCH …/users/:username` · `PUT …/users/:username/roles` | outlet.users.manage |
| Outlets | `POST /outlets` · `GET /outlets` · `GET, PATCH /outlets/:outletSlug` · `PATCH …/status` · `POST …/managers` | outlets.manage |
| Products | `GET, POST /products` · `GET, PATCH /products/:productSlug` · `PATCH …/status` | catalog.manage |
| Assignment | `PUT /outlets/:outletSlug/products/:productSlug` `{price_override, is_active}` | catalog.assign |
| POS catalog | `GET /outlets/:outletSlug/catalog` (sellable products, effective price, stock; search name/SKU/barcode, category filter, paged in a stable order) | catalog.view |
| POS categories | `GET /outlets/:outletSlug/catalog/categories` (distinct categories of what can be sold now, A to Z) | catalog.view |
| Stock | `GET /outlets/:outletSlug/inventory` · `PATCH …/inventory/:productSlug` `{change, low_stock_threshold?}` | inventory.view / .manage |
| Sales | `POST /outlets/:outletSlug/sales` (`Idempotency-Key` header) | pos.sell |
| Sales | `GET /outlets/:outletSlug/sales` · `GET …/sales/:receiptNo` | sales.view |
| Void | `POST /outlets/:outletSlug/sales/:receiptNo/void` `{reason}` | sales.void |
| Reports | `GET /reports/revenue-by-outlet` · `GET /reports/top-products?limit=5` | reports.view_all |
| Reports | `GET /outlets/:outletSlug/reports/summary` | outlet.reports.view |
| Audit | `GET /audit-logs` · `GET /outlets/:outletSlug/audit-logs` | audit.view_all / outlet.audit.view |
| Live | `GET /stream/hq` · `GET /outlets/:outletSlug/stream` (Server-Sent Events) | reports.view_all / sales.view |

## 4. The sale transaction
Request: `{ payment_method, items: [{ product_slug, quantity }] }` with an `Idempotency-Key` header.

1. **Normalise:** merge duplicate lines and sort them by product id. If the same key was already used: identical request → return the original sale (200); different request → 409.
2. **BEGIN.** Load the sellable products for this outlet (missing → 422). Price = override or base price, calculated in integer cents.
3. **Deduct stock line by line, in id order**, with
   `UPDATE … SET quantity = quantity - :q WHERE … AND quantity >= :q`. If no row is updated → 409 with requested vs available, and everything rolls back.
4. **Take the receipt number last**, with
   `UPDATE outlet_receipt_counters SET last_number = last_number + 1 … RETURNING`. The counter row is locked as briefly as possible.
5. Insert the sale (`GUL-000042`) and its lines, then **COMMIT** → 201. The `sale.completed` event is published **after** the commit.

**Why this is correct when many tills check out at once:**
- A waiting conditional `UPDATE` re-checks its condition against the newly committed row, so stock can't be oversold even at the default READ COMMITTED isolation.
- The per-outlet counter row serialises numbering for that outlet only, and a rollback returns the number, so the sequence has no gaps.
- Locks are always taken in the same order (stock rows by id, then the counter), so deadlocks can't happen.
- The database backs it up: `UNIQUE(outlet_id, receipt_no)`, `UNIQUE(outlet_id, idempotency_key)` and `CHECK(quantity >= 0)`.

**Void:** one transaction. `UPDATE sales SET status='VOIDED' … WHERE … AND status='COMPLETED'` (no row updated → 409), then restore the stock in id order, then publish `sale.voided`.

## 5. Events
**Invariants** (stock, receipt numbers, sales, and creating an outlet with its counter and Manager role) are committed **inside** the transaction. **Side effects** run in listeners **after** the commit, so a failing listener never breaks a request.

Every event uses the envelope `{ event_id, type, version, occurred_at, actor_user_id, outlet_id, payload }`, the same shape a Kafka message would have later.

| Event | Listeners |
|---|---|
| `sale.completed` | recalculate the daily summary · low-stock check · live push · audit |
| `sale.voided` | recalculate the daily summary · live push · audit |
| `inventory.adjusted` | low-stock check · audit |
| `inventory.low_stock` | live push · audit |
| `outlet.created` · `outlet.manager_assigned` · `outlet.status_changed` | audit · live push · end sessions when an outlet closes |
| `user.*` · `role.permissions_changed` | audit · clear the permission cache |
| `product.*` · `outlet_product.assigned` | audit |

**Reports** read `outlet_daily_product_sales`, a small summary table recalculated per outlet and day by the sale listeners. Re-running a recalculation gives the same result, and a CLI can rebuild any date range.
**Report responses are cached** in memory (TTL plus clearing on sale events); `?fresh=yes` bypasses the cache.

## 6. Frontend
- **One app, two consoles:** HQ (`/hq/*`) and Outlet (`/outlet/$outletSlug/*`), with one login. Each console has its own theme.
- **Where state lives:**
  - server data → TanStack Query
  - global, persisted state (auth, POS carts, theme) → Redux Toolkit + redux-persist
  - state shared within one page → Context + `useReducer` (no prop drilling)
  - one component only → `useState`.
- **Routing:** each route declares the permission it needs. Menus are built from those declarations, and route guards redirect to login or a 403 page.
- **POS screen:**
  - category tabs, plus search by name, SKU or barcode
  - stock badges on each product
  - one active cart and up to 5 on hold
  - the checkout key is reused on retry
  - a printable 80mm receipt.
- **Styling:** Tailwind v4 directives (`@theme`, `@layer components`, `@apply`, `@utility`), short class lists in JSX, Sera UI components.

## 7. Testing
**Tools:** backend = Jest + ts-jest + supertest on a separate Postgres database (`npm test` recreates it). Frontend = Vitest + Testing Library + MSW for components and API behaviour, Playwright for the end-to-end sell flow. Every module ships with its tests in the same commit.

**Functional:**
- the happy-path sale
- an unassigned product → 422
- the second line short → 409, with the first line's stock restored and the counter unchanged
- a retried checkout returns the same sale and deducts stock once
- voids restore stock and are excluded from reports
- RBAC: no escalation, and no access to another outlet.

**Concurrency** (requests fired in parallel):
- 50 sales against stock of 100 → receipts exactly 1–50
- 30 sales against stock of 10 → exactly 10 succeed, stock ends at 0
- two outlets selling at once → each has its own sequence
- 10 identical retries → 1 sale
- opposite line order → no deadlocks.

**Events:**
- the summary is correct after a sale and after a void
- the low-stock alert fires exactly once
- a rolled-back sale emits nothing.

## 8. Milestones
| # | Milestone | Status |
|---|---|---|
| M0 | Monorepo, backend + frontend boilerplate, health check, env validation, CORS | ✅ done |
| M1 | Migrations (15 tables), seeds (permissions, Super Admin), models, admin CLI, demo data | ✅ done |
| M1b | Swagger API docs setup (`/api-docs`) | ✅ done |
| M2 | Auth, decorators, roles, users, outlets + managers, with tests | done (merged to backend-dev) |
| M3 | Products, assignment + price override, POS catalog, stock | done (merged to backend-dev) |
| M4 | Sales transaction, idempotency, void, sales lists, functional + concurrency tests | done (merged to backend-dev) |
| M5 | Event bus, audit, low-stock, daily summary, reports + report cache, permission cache | done (merged to backend-dev) |
| M5b | Live updates (SSE) | optional |
| M6 | Frontend: consoles, POS + carts, sales/void, stock, HQ pages, users/roles, dashboard | |
| M7 | Dockerfiles, docker-compose, deployment | |
| M8 | README + architecture document | |

**Git flow:** `main` ← `backend-dev` (backend and repo work) and `main` ← `frontend-dev` (frontend work), each fed by `<project>-<type>/<name>` branches, e.g. `backend-feature/m1-database`, `frontend-bugfix/cart-total` (project: backend · frontend · repo; type: feature · bugfix · quickfix). Work branches merge into their integration branch with `--no-ff`, which is tested locally; it is merged into `main` once that part of the project is complete. Commits follow the Conventional Commits format.

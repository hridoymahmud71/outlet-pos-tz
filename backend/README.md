# OutletPOS — Backend

Express + TypeScript + Sequelize API on PostgreSQL.
**Done so far:**
- configuration and error handling, plus a health endpoint
- the full database: migrations, models, seed data
- an admin CLI and demo data.

The API modules (auth, catalog, sales…) come next.

## Setup
```powershell
copy .env.example .env    # fill DB_PASSWORD, JWT_SECRET and DEMO_USER_PASSWORD
npm install
npm run migrate:up        # creates all tables, indexes, permissions and the Super Admin role
npm run seed:all          # optional: demo outlets, products, stock, users, sales and audit log
npm run dev               # http://localhost:4000
```
Check http://localhost:4000/api/v1/health:
- **200** `"database": "up"` when the database is reachable.
- **503** `"database": "down"` when it isn't. The API keeps running.

The database is the local PostgreSQL you manage in pgAdmin. Create a database named `db_techzu_test` first; the root README has the steps.

## Environment variables
The app checks them at startup and refuses to start if one is missing or invalid.

| Variable | Default | Notes |
|---|---|---|
| `NODE_ENV` | `development` | `development` · `test` · `production` |
| `PORT` | `4000` | API port |
| `DB_HOST` | — required | e.g. `localhost` |
| `DB_PORT` | `5432` | some local installs use `5433` |
| `DB_NAME` | — required | `db_techzu_test` |
| `DB_USER` | — required | e.g. `postgres` |
| `DB_PASSWORD` | empty | your Postgres password |
| `DB_SSL` | `false` | `true` for hosted Postgres (e.g. Neon) |
| `DB_POOL_MAX` | `20` | max DB connections per process |
| `ALLOWED_ORIGINS` | `http://localhost:5173` | comma-separated frontend origins (CORS) |
| `TRUST_PROXY` | `1` | reverse proxies in front of the API (`0` = none). Decides which client IP the rate limits count; see Limits and logging |
| `JWT_SECRET` | — required | at least 32 characters |
| `TEST_DB_NAME` | `<DB_NAME>_e2e` | optional: database used by `npm test` (must contain "test") |
| `JWT_EXPIRES_IN` | `12h` | token lifetime (e.g. `30m`, `12h`, `7d`) |
| `BUSINESS_TZ` | `Asia/Dhaka` | IANA time zone that decides which day a sale belongs to in the reports, and in the day filters of the sales list and audit log when no `tz` is sent (the web app sends the browser's zone) |
| `DEMO_USER_PASSWORD` | — | shared password of every demo user; only used by the seed scripts |
| `ADMIN_PASSWORD` | — | optional, only for `admin:create`; if unset you're prompted (input hidden) |

## Database

### Migrations
- Raw-SQL migrations live in [`migrations/`](./migrations) as `YYYY-MM/DD/YYYY-MM-DD-NNN-name.sql`, each with a `.down.sql` to undo it.
- They run in order through Umzug. Every migration runs in its own **transaction**, so a failure leaves nothing half-applied.
- Applied migrations are recorded in the `schema_migrations` table.

| Command | Does |
|---|---|
| `npm run migrate:up` | apply all pending migrations |
| `npm run migrate:down` | undo the last migration |
| `npm run migrate:down -- --all` | undo every migration |
| `npm run migrate:pending` / `migrate:executed` | list pending / applied migrations |
| `npm run migrate:create -- add-something` | create an empty up/down pair for today |

| Migration | Creates |
|---|---|
| `001-create-outlets-and-identity` | outlets, users, user_tokens, permissions, roles, role_permissions, user_roles |
| `002-create-catalog` | products, outlet_products |
| `003-create-store-operations` | outlet_inventory, outlet_receipt_counters, sales, sale_items |
| `004-create-audit-and-reporting` | audit_logs, outlet_daily_product_sales |
| `005-create-indexes` | pg_trgm extension and 15 performance indexes |
| `006-seed-permissions-and-super-admin` | the 17 original permissions, and the system **Super Admin** role with all of them |
| `2026-12-03-001-outlets-access-permission` | the `outlets.access` permission (18 in all), given to **Super Admin** |

Migrations 001–005 are generated from [`../schema-design/schema.sql`](../schema-design/schema.sql) and [`indexing.sql`](../schema-design/indexing.sql), and were checked to produce an **identical** schema (316 columns, constraints and indexes compared).

### First admin
```powershell
npm run admin:create -- --name "Jane Doe" --email jane@example.com --username jane
```
- Creates an HQ user with the **Super Admin** role.
- The password is prompted (hidden) or read from `ADMIN_PASSWORD`. It's never accepted as an argument, so it can't end up in shell history.
- Duplicate emails or usernames and invalid input are rejected.

### Demo data
One command fills a database with a believable demo, in the right order (people and catalog, then sales history, then the audit log):
```powershell
npm run seed:all                      # medium demo; refuses if demo data already exists
npm run seed:all -- --scale small     # small | medium | large
npm run seed:all -- --reset           # wipes business data first (keeps permissions + Super Admin role)
```
The three steps are also separate commands: `seed:demo` (`--scale`, `--reset`), `seed:demo-sales` (`--scale`, `--days N`, `--force`) and `seed:demo-audit` (`--force`). Run separately, keep that order. `--reset` is blocked when `NODE_ENV=production`.

Sales go through the real sale code (stock, receipt numbers, prices and voids behave as at the till). The random numbers come from a fixed seed, so a given size produces the same demo each time. The shelves are put back to their designed levels after the history is made, so the stock page shows a mix of healthy, low and empty items.

| Size | Outlets | Products | Days of sales | Sales (about) | Time (about) |
|---|---|---|---|---|---|
| `small` | 4 | 60 | 14 | 430 | 15 seconds |
| `medium` (default) | 8 | 180 | 45 | 4,600 | 1 to 2 minutes |
| `large` | 8 | 300 | 90 | 12,000+ | several minutes |

Outlets (the first four are the `small` set):

| Outlet | Status | Notes |
|---|---|---|
| **Gulshan** `GUL` | ACTIVE | busiest, most of the catalog |
| **Dhanmondi** `DHN` | ACTIVE | its seller role is named "Salesman" |
| **Banani** `BAN` | ACTIVE | |
| **Uttara** `UTR` | UPCOMING | stock pre-loaded, no staff, no sales yet |
| **Mirpur** `MIR` | ACTIVE | |
| **Bashundhara** `BSH` | ACTIVE | "Salesman" role |
| **Motijheel** `MOT` | TEMPORARILY_CLOSED | has sales history |
| **Mohammadpur** `MHP` | CLOSED | has sales history; its staff cannot sign in |

The catalog mixes ACTIVE, UPCOMING (pre-loaded stock, not sellable) and DISCONTINUED (clearance until stock hits 0) products across T-Shirts, Shirts, Jeans, Jackets, Hoodies, Trousers, Panjabi and Accessories, with some per-outlet price overrides.

**Demo users.** Every one of them has the password set in `DEMO_USER_PASSWORD`. Emails are `<username>@outletpos.test`. They exist at different permission levels in each panel, for testing what each level can and cannot do.

Head office:

| Username | Role | What it can do |
|---|---|---|
| `admin` | Super Admin | everything, including entering any outlet |
| `merchandiser` | Merchandiser | manage the catalog, assign products to outlets, all reports |
| `hq-supervisor` | Regional Supervisor | manage outlets, enter any outlet (`outlets.access`) to view sales and adjust stock; no selling, voiding or staff changes |
| `hq-coordinator` | Outlet Coordinator | manage outlets, assign catalog, all reports; cannot enter outlets |
| `hq-auditor` | Auditor | the head office audit log and all reports; cannot enter outlets |
| `hq-analyst` | Report Analyst | all reports only |
| `hq-staffadmin` | Staff Admin | head office users and roles only |

Each outlet (Mirpur, Gulshan and the other active ones; shown for Gulshan, same pattern with the outlet's name):

| Username | Role | What it can do |
|---|---|---|
| `gulshan-manager` | Outlet Manager | everything in the outlet: staff, roles, sales, voids, stock, reports, audit |
| `gulshan-assistant` | Assistant Manager | sell, void, adjust stock, reports and audit; no staff or roles |
| `gulshan-cashier` | Cashier (Salesman in Dhanmondi and Bashundhara) | sell and view sales, catalog and stock |
| `gulshan-stock` | Stock Keeper | view and adjust stock and catalog; no selling |
| `gulshan-viewer` | Viewer | read-only: sales, catalog, stock, reports and audit |
| `gulshan-former` | Cashier, disabled | account exists but sign-in is refused (Gulshan and Banani only) |

The two closed outlets keep only a manager, an assistant and a seller (their sign-in is refused while closed), and Uttara has no staff.

## API documentation

Swagger UI is served at **`/api-docs`** (raw spec at `/api-docs.json`), e.g. http://localhost:4000/api-docs.
Use **Authorize** to paste a JWT from `POST /api/v1/auth/login` and try protected endpoints.
The docs are hand-written YAML next to each module (`src/modules/<module>/<module>.swagger.yaml`).

## Tests

Jest + ts-jest + supertest against a real, separate Postgres database (`<DB_NAME>_e2e`, never your dev data).

```powershell
npm test            # recreate the test DB, apply migrations, run everything
npm run test:run    # run again without resetting the DB
npm run test:watch  # re-run on change
```

## CORS
- **Local dev:** the frontend dev server forwards `/api` to the API, so the browser only talks to one origin and there's nothing to configure.
- **Deployment:** set `ALLOWED_ORIGINS` to the exact frontend URL(s), for example `https://outletpos.vercel.app`. That means scheme + host, plus a port if it isn't the default. A trailing slash is fine.
  - Any origin not on the list gets no CORS headers, so the browser blocks it. Forgetting the live frontend URL here is the usual cause of "blocked by CORS policy".
- Preflights allow `Content-Type`, `Authorization`, `Idempotency-Key` and `X-Request-Id`, and browsers cache them for 10 minutes. The browser may read `X-Request-Id`, `Retry-After` and the `RateLimit-*` headers. Cookies aren't used (bearer tokens), so credentials stay off.

## Limits and logging
Rate limits are counted per client IP and answer `429` in the usual envelope, with `Retry-After` and `RateLimit-*` headers. They are off under `NODE_ENV=test`.

| Where | Limit |
|---|---|
| Every `/api` request (the health check is not counted) | 300 per minute |
| Any request that changes data (`POST`, `PUT`, `PATCH`, `DELETE`) | 120 per minute |
| `POST /outlets/:slug/sales` | 60 per minute |
| `/reports/*` | 30 per minute |
| `POST /auth/login` | 20 failed attempts per 15 minutes (successful sign-ins do not count) |

- Behind a host's proxy the client IP comes from `X-Forwarded-For`. `TRUST_PROXY` must equal the number of proxies in front of the API, or all visitors look like one address and share one budget (too high lets a client pick its own IP).
- Search text is escaped before it reaches `ILIKE`, so `%` and `_` typed by a visitor are plain characters (`utils/like.utils.ts`).
- Every response carries `X-Request-Id` (a plain id sent by the caller is reused, anything else is replaced). Each request writes one JSON log line: time, id, method, path, status, duration, IP and user id. Query strings, bodies and the `Authorization` header are never logged. The health check is not logged, and nothing is logged under test.

## Scripts
| Command | Does |
|---|---|
| `npm run dev` | run with auto-reload (tsx watch) |
| `npm run build` | compile to `dist/` |
| `npm start` | run the compiled API |
| `npm run typecheck` | TypeScript check only |
| `npm run format` | Prettier |
| `npm run migrate:*` | see [Migrations](#migrations) |
| `npm run admin:create` | create a Super Admin HQ user |
| `npm run seed:all` | the whole demo: people and catalog, sales history, audit log (`--scale`, `--reset`) |
| `npm run seed:demo` | load demo outlets, catalog, stock and people |
| `npm run seed:demo-sales` | add demo sales and voids over the past days (needs `seed:demo`) |
| `npm run seed:demo-audit` | write audit lines for the demo data already in the database |
| `npm run reports:rebuild -- --from 2026-01-01 [--to ...] [--outlet slug]` | rebuild the daily sales summary (the reports read model) from the sales table |

## Structure
```
migrations/            YYYY-MM/DD/*.sql + *.down.sql (outside src/: not compiled, same path in dev and dist)
src/
  app.ts               Express app: security headers, CORS, JSON, routes, 404, error handler
  server.ts            starts HTTP server, connects DB, graceful shutdown
  routes.ts            mounts module routers
  config/              env (validated), database (Sequelize), cors
  constants/           routes, permissions + system roles, status values
  db/                  migrator (Umzug, one transaction per migration)
  models/              one Sequelize model per table + index.ts wiring associations
  middlewares/         asyncHandler, notFound, errorHandler
  modules/<name>/      <name>.route.ts · .controller.ts · .service.ts · .repository.ts · .validation.ts
  scripts/             runMigrations, createAdmin, seedDemo
  types/               response envelope types
  utils/               password (bcrypt), slug, money (integer cents)
```
- Responses use one envelope: `{ status, message, data?, meta? }`, and errors are `{ status, message, errors? }`.
- Model attributes are **snake_case**, so JSON matches the database columns with no mapping layer.
- BIGINT ids come back as JS numbers. Money columns come back as strings and are converted to integer cents (`utils/money.utils.ts`) for any arithmetic.

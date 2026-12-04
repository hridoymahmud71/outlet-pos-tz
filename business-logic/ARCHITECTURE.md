# OutletPOS: Architecture

A multi-outlet retail point-of-sale system. **HQ** manages the master catalog, outlets, prices and reports. Each **outlet** sells from its own
stock. The assessment brief is written for F&B; this build is for clothing retail, and the README maps the brief's words to ours
(menu becomes catalog, menu item becomes product).

This document has two halves. **Part A** describes the system as it is built. **Part B** explains how it grows: scaling to 10 outlets and
100,000 transactions a month, becoming microservices, and working offline. The brief asks for Part B in words only; Part A is what runs.

Related files: business rules in [`business-logic.md`](./business-logic.md), the build plan in
[`current-implementation.md`](./current-implementation.md), the table reference in [`../schema-design/schema.md`](../schema-design/schema.md), and
the public ERD at [dbdiagram.io](https://dbdiagram.io/d/6b0fc4136693da12cf1c8434).

---

# Part A. The system as built

## 1. The shape of it

```
 Browser (React app)
     │  /api/v1/...
     ▼
 Web: static files (nginx in Docker, Render static site online)  ── forwards /api ──►
                                                                                      │
                          API: Express, one process per container  ◄──────────────────┘
                          request id → rate limit → validation → login check → permission check
                                       → service (rules) → repository (SQL)
                                             │                                   │
                                             ▼                                   ▼
                                  PostgreSQL, 15 tables               in-process event bus (after commit)
                                                                      audit · report summary · low stock · cache
```

| Part | Choice |
|---|---|
| Database | PostgreSQL, 15 tables, versioned raw-SQL migrations (Umzug) |
| Backend | Node.js, Express 4, TypeScript, Sequelize 6, yup validation, http-errors |
| Frontend | React 19, TypeScript, Vite, TanStack Router and Query, Redux Toolkit, React Hook Form with Zod, Tailwind with Sera UI |
| Tests | Backend: Jest and supertest against a real PostgreSQL. Frontend: Vitest, Testing Library and MSW |
| Delivery | A Dockerfile for each app, `docker-compose.yml`, and a Render and Neon blueprint (`render.yaml`) |

One repository holds everything: `backend/`, `frontend/`, `schema-design/`, `business-logic/` (this document), `docs/`.

## 2. How the backend is organised

Every feature is a module with the same files: **route, controller, service, repository**, plus validation and types. Each layer has one job.

| Layer | Job |
|---|---|
| **Route** | One line per endpoint. |
| **Controller** | Reads the request, calls a service, sends the answer. Errors are not caught here: one global error handler turns them into the standard response. |
| **Service** | The business rules. |
| **Repository** | The only code that talks to the database. |

Login, permission and validation checks are decorators on controller methods, in a fixed order: logged in, allowed to do this, allowed in this outlet,
input valid. A module never reads another module's tables; it calls that module's service or reacts to its events.

The API always answers in the same envelope (`status`, `message`, optional `data`, `meta`, `errors`), under `/api/v1`, in snake_case. URLs use readable
slugs (`/outlets/gulshan/products/basic-tee-m-black`), never internal ids.

The frontend follows the same discipline: **routes** only describe URLs, **pages** hold page state, **features** hold the API calls, queries and forms.
Server data lives in TanStack Query and never in Redux. Menus are generated from each route's required permission, never hard-coded.

## 3. The data model

[Full ERD](https://dbdiagram.io/d/6b0fc4136693da12cf1c8434) and a column-by-column reference in [`schema.md`](../schema-design/schema.md).

```mermaid
erDiagram
    outlets ||--o{ users : "home outlet (HQ users have none)"
    outlets ||--o{ roles : "outlet roles"
    users ||--o{ user_tokens : "login sessions"
    users ||--o{ user_roles : has
    roles ||--o{ user_roles : granted
    roles ||--o{ role_permissions : holds
    permissions ||--o{ role_permissions : in
    products ||--o{ outlet_products : "assigned to"
    outlets ||--o{ outlet_products : carries
    outlet_products ||--o| outlet_inventory : "stock of"
    outlets ||--|| outlet_receipt_counters : numbers
    outlets ||--o{ sales : sells
    users ||--o{ sales : "created by"
    sales ||--o{ sale_items : lines
    products ||--o{ sale_items : sold
    outlets ||--o{ outlet_daily_product_sales : "report summary"
    products ||--o{ outlet_daily_product_sales : "report summary"
    users ||--o{ audit_logs : actor
    outlets ||--o{ audit_logs : "where"
```

Six groups of tables:

| Group | Tables | What they hold |
|---|---|---|
| Organisation | `outlets` | The stores and their lifecycle (upcoming, active, temporarily closed, closed). |
| Identity and access | `users`, `user_tokens`, `roles`, `permissions`, `role_permissions`, `user_roles` | Who can sign in and what each person may do. A user without an outlet is head office. |
| Catalog | `products`, `outlet_products` | The master catalog, which outlet carries what, and the per-outlet price override. |
| Stock | `outlet_inventory`, `outlet_receipt_counters` | Units on hand per outlet and product, and the last receipt number per outlet. |
| Sales | `sales`, `sale_items` | Each completed sale and its lines, with the prices actually charged. |
| Audit and reports | `audit_logs`, `outlet_daily_product_sales` | An append-only history, and a small read table for reports. |

**Constraints the database enforces itself** (so a bug in the code cannot break them): stock cannot be negative; a product is unique by SKU and slug; a receipt number is unique
per outlet; an idempotency key is unique per outlet; foreign keys everywhere; a sale line's total equals price times quantity; stock can exist only for a product assigned to
that outlet. Outlets and products are **never deleted**: they change status, so sales history always stays readable.

**Indexes** match every list, filter and search: the outlet-and-date index on sales, trigram indexes for text search on products, indexes behind every foreign key, and
`fillfactor 80` on the two tables updated on every sale, so updates stay in place and the tables do not bloat. The indexes are in [`indexing.sql`](../schema-design/indexing.sql).

## 4. A sale, step by step

This is the heart of the system and the part the brief stresses: correct receipts under concurrent requests.

1. The till sends only product slugs and quantities, with an `Idempotency-Key`. **Prices are never sent**; the server prices the sale.
2. If that key was used before for the same cart, the **original sale is returned** and nothing happens twice.
3. One **database transaction** starts. Inside it:
   - every product is checked as sellable at this outlet and priced (`outlet price override`, otherwise the base price);
   - stock is taken with one conditional update per product: `quantity = quantity - n WHERE quantity >= n`. If a row is not updated, the whole sale is refused (409);
   - rows are always locked in the same order (by product id), so two tills cannot deadlock;
   - **last**, the outlet's receipt counter is incremented (`last_number + 1`), so that lock is held for the shortest possible time;
   - the sale and its lines are saved with the charged prices.
4. If anything fails, **everything rolls back**, including the receipt number, so numbers have no gaps.
5. After commit, a `sale.completed` event is published. Audit, the report summary, low-stock alerts and cache clearing react to it. A failing listener
   cannot undo the sale.

A **void** works the same way in reverse: it needs a reason, returns the stock, keeps the receipt number forever, and cannot be repeated.

## 5. Who can do what

- **Two scopes.** HQ users (no outlet) and outlet users (one outlet). Outlet users can only ever act inside their own outlet.
- **Permissions are fixed codes** (`pos.sell`, `sales.void`, `inventory.manage`, `catalog.manage`, and so on). **Roles** are named bundles of them. HQ has company-wide roles;
  each outlet manager creates the outlet's own roles (a "Cashier" at one outlet, a "Salesman" at another). A manager can only grant permissions they hold themselves.
- **HQ working inside an outlet** needs the `outlets.access` permission as well, so a head-office auditor can see reports without being able to sell.
- **Sessions can be revoked.** Each login token is stored hashed, so logging out, deactivating a user, or closing an outlet ends the session on the server at once.
- The frontend hides what you may not do, but the **server decides**: every endpoint checks the permission itself.

## 6. Events, reports and the audit log

- **Events.** Every business action publishes a versioned event (id, type, time, payload) after its transaction commits. Listeners write the audit line, refresh the report summary,
  raise low-stock alerts and clear cached reports. Listeners are written to be safe to run twice.
- **Reports** (revenue by outlet, top five products per outlet, an outlet summary) read the small **daily summary table** (one row per outlet, day and product), not raw sales.
  It is updated within milliseconds of each sale or void. A cache sits in front: 60 seconds for ranges that include today, one hour for finished days, cleared when a sale or void
  happens, and a `fresh=yes` option to recompute at once.
- **Time zones.** Times are stored in UTC. A "day" for reports is the viewer's own day, or the business time zone when none is sent.
- **Audit log.** One append-only line per action (who, what, where, and the details), searchable by date, outlet, type and person.

## 7. Safety and operations

| Concern | What is in place |
|---|---|
| Input | Every request body, query and parameter is validated; unknown fields are dropped; lengths and sizes are capped. |
| SQL injection | Values are always bound parameters, never joined into the query text. Search text is also escaped, so a typed `%` or `_` is a plain character. |
| Passwords and tokens | bcrypt (12 rounds); signed tokens that are also stored hashed and can be revoked; a login for an unknown user takes as long as a real one. |
| Abuse | Per-IP rate limits: everything, anything that changes data, sales, reports, and login (the strictest). |
| Browsers | CORS allows only the configured origins; standard security headers; no cookies. |
| Errors | Known errors keep their message; anything unexpected becomes a generic 500, never leaking internals. |
| Tracing | Every response carries `X-Request-Id`; each request writes one JSON log line (no bodies, no query strings, no tokens). |
| Configuration | Environment variables are validated at start; the app refuses to boot with a missing or weak setting. |

## 8. Running it

- **Docker.** One Dockerfile per app (the API in three stages, running as an unprivileged user with a health check; the web app built then served by nginx), and a
  `docker-compose.yml` that starts the database, applies migrations, then the API and the web app. Demo data is a separate opt-in step (`seed:all`).
- **Deployed instance.** `render.yaml` describes an API container and a static site on Render, with the database on Neon. The API applies pending migrations as it starts.
  Steps are in [`../docs/deploy.md`](../docs/deploy.md).
- **Tests.** Hundreds of backend tests (against a real database, with concurrency checks) and frontend tests run before every merge. Running them inside the Docker build is
  written but switched off in our deployments to save time, with the reason written next to each switch.

---

# Part B. How it grows

## 9. What the brief asks, and where it is answered

| The brief asks | Section |
|---|---|
| How does the design evolve for **10 outlets and 100,000 transactions a month**? Database, reporting, infrastructure, architecture | 11 and 12 |
| How could it become **microservices**? What separates, and why | 13 |
| How does an **offline POS** sync sales to HQ when the internet returns? | 14a |
| How do the **POS and KDS** keep working together while offline? | 14b |

The brief says the build does not need to support this scale; it asks us to explain how it *could*. So each part below has the
same three beats: **what we have today**, **what it becomes**, and **the signal that tells us to change**. We only change when the
signal appears, never because a tool is fashionable.

## 10. Where today's design will strain

Part A described the system. This table lists, piece by piece, what it does today and where it will strain as the load grows.

| Piece | How it works today | Where it will strain |
|---|---|---|
| **A sale** | One short database transaction: price the lines on the server, take stock, take the next receipt number, save. Any failure rolls everything back. | Nothing at this size. |
| **No negative stock** | One conditional update (`quantity >= wanted`); zero rows changed means a 409. Rows are locked in a fixed order, so two tills cannot deadlock. | Only a single hot product at flash-sale volumes. |
| **Receipt numbers** | One counter row per outlet, taken last in the transaction. Numbers are gapless and sequential per outlet. | The counter serialises sales *within one outlet*: fine for a till, a limit for thousands of sales a second in one shop. |
| **Retries** | The till sends an `Idempotency-Key`; a repeat returns the original sale and never charges twice. | None. This is also what makes offline sync safe later. |
| **Reports** | A small read table (`outlet_daily_product_sales`) kept fresh by sale events, so a report never scans raw sales. Plus an in-memory cache with short lifetimes. | The cache lives inside one API process. |
| **Events** | An in-process event bus: sales publish after commit; audit, reports and low-stock listeners react. A broken listener cannot undo a sale. | If the process dies mid-listener, that event is lost. |
| **Audit log** | Every business action writes one append-only line through the same events. | Grows steadily; needs partitioning in time. |
| **Protection** | Rate limits per IP, request ids and one JSON log line per request, validated input, permission checks on every route. | The limit counters live in one process. |
| **Running it** | Docker images for API and web, a compose file, a Render + Neon blueprint, migrations applied at start. | One API instance on free tiers. |
| **Indexes** | Every list, filter and search has one; trigram indexes for text search; `fillfactor 80` on the two tables updated on every sale. | Re-check with `EXPLAIN` as data grows. |

The honest short version: **everything that is hard to change later is already right** (transactions, constraints, ids, idempotency,
events, module boundaries). What is missing is mostly operations: a second instance, backups and a replica, Kafka.

## 11. The numbers

| | |
|---|---|
| 100,000 sales a month | about 3,300 a day |
| spread over 10 outlets | about 330 per outlet per day, about 28 per outlet per hour |
| across the whole system | about **0.08 sales per second** |
| a busy peak, 20 times the average | about **2 sales per second** |
| rows per year | sales 1.2 million, sale lines about 3.6 million, audit lines about 1.6 million (the demo data produced 1.3 audit lines per sale) |

Two sales a second is small for PostgreSQL. A sale is about ten queries, so the peak is roughly 20 queries a second, and locks are per
row and held for milliseconds. **The current design already handles 10 outlets and 100,000 transactions a month on one database and one
or two API instances.** The work to grow is about reliability, report speed as history piles up, and readiness for 100 or more outlets.

## 12. The scaling plan

### a. Database

Think of it as a ladder. Take the next rung only when its signal shows.

| Rung | What to do | Signal |
|---|---|---|
| **Now** | One PostgreSQL; indexes for every query; constraints; short transactions; row locks. | |
| **Day one in production** | Managed Postgres with automatic backups, point-in-time recovery, a standby for failover, and a restore drill. Target: lose at most minutes of data, be back in under 15 minutes. | Going live. |
| **More API instances** | A connection pooler (PgBouncer) in front of the database. | Connections near the limit. |
| **Reports load the main database** | A read replica for reports, audit and sales lists. Selling and stock changes stay on the primary. A few seconds of lag is fine for a report. | Dashboards slow down tills. |
| **Tables reach tens of millions of rows** | Monthly partitions, audit log first, then sales. Partitions older than 12 months are archived. Dashboards keep reading the small summary table. | Years at 10 outlets, months at 100. |
| **Hundreds of outlets** | Shard by outlet. Every sale touches exactly one outlet, so it splits cleanly. HQ reports come from a warehouse. | Thousands of sales a second. |

**We scale out, not up.** The API keeps no state of its own, so capacity comes from adding containers. The database scales out in three ways:
read replicas take the reads, partitions keep history manageable, and sharding by outlet spreads the writes. We do not rely on ever-bigger machines.

**Retention.** Detailed sales and audit lines stay in the main database for **12 months**. Older months are detached as whole partitions and archived to cheap
storage, not deleted. The daily summary table is tiny and is kept forever, so old reports still work.

### b. Reporting performance

Principle: **reports must never slow the tills**, so they read pre-added-up data, not raw sales.

| Stage | What | Signal |
|---|---|---|
| **Now** | The daily summary table (about 1,000 rows a day, against about 10,000 raw sale lines) updated within milliseconds of each sale; an in-process cache (60 seconds for ranges that include today, one hour for finished days, cleared when a sale or void happens); a `fresh=yes` option that recomputes at once. | |
| **Next** | Move the cache to **Redis** so every API instance shares it and a sale clears the right entries for all of them. | A second API instance. |
| **Then** | Run report queries on the read replica. Add a monthly summary table for year views. Make big CSV exports background jobs that produce a download link. | Long date ranges feel slow. |
| **Later** | Stream changes to a columnar warehouse (ClickHouse or BigQuery) for ad-hoc analysis and long history. | Analysts need freedom the app should not give. |

Trade-off, stated plainly: report numbers can be a few milliseconds behind. Receipts, the sales list and stock are always exact.

### c. Infrastructure

| | Today | For 10 outlets |
|---|---|---|
| **Web app** | Static site on Render | Static files behind a CDN |
| **API** | One container | **Two or more** identical containers behind a load balancer, so a deploy or a crash does not stop sales |
| **Database** | Neon free tier | Managed Postgres (section 12a), close to the outlets (for example Singapore or Mumbai) |
| **Health** | `/api/v1/health` checks the database | A separate "alive" and "ready" check for the balancer |
| **Delivery** | Tests run locally before merging; Docker build on deploy | CI runs lint, types and all tests (backend against a real Postgres); migrations are their own release step, with expand, migrate, contract for zero downtime |
| **Watching it** | One JSON log line per request with an id | Metrics (latency, errors, checkout time, pool use, replica lag), tracing, and alerts on slow checkout and 5xx |
| **Security** | Rate limits, helmet, validated input, hashed passwords, revocable tokens | TLS everywhere, an edge firewall, a secrets manager with key rotation, a database user that cannot change the schema |

**One thing to fix before a second API instance.** Four things live inside the API process today, and a second instance would see
different copies of each:

1. the report cache,
2. the permission cache,
3. the rate-limit counters,
4. the in-process event bus (listeners only run on the instance that made the sale).

Redis fixes the first three. The fourth is the **outbox** in section 12d. Anything that writes to the database (audit, summaries) is
already safe on any instance.

### d. How the architecture evolves

```mermaid
flowchart TD
    P1["<b>Phase 1: Modular monolith</b> (today)"]
    P2["<b>Phase 2: Outbox table and worker process</b><br/>when: a second API instance, or lost events matter"]
    P3["<b>Phase 3: Outbox publishes to Kafka</b><br/>when: several consumers or teams"]
    P4["<b>Phase 4: Extract services</b> (Reporting first)<br/>when: team or scaling boundaries"]
    P5["<b>Phase 5: Offline-first store edge</b><br/>when: store networks are unreliable"]
    P1 --> P2 --> P3 --> P4 --> P5
```

- **Phase 1, today.** Modules own their tables and talk through services or events. Events already carry the shape a broker needs
  (id, type, version, time), so nothing is rewritten later.
- **Phase 2.** Each sale also writes its events to an `outbox` table *in the same transaction*. A relay publishes them, and listeners
  move to a worker process. After this, no event is lost if a process dies, and API containers only serve requests.
- **Phase 3.** The relay publishes to **Kafka**. Listeners become consumers that ignore an event id they have seen, and each service
  keeps its own consumer group. Kafka distributes facts *after* they are committed; it never decides a sale, which stays one short
  database transaction. Events are keyed by outlet, so each outlet's events stay in order.
- **Phase 4.** Extract along existing seams (section 13).
- **Phase 5.** Offline-first (section 14).

### e. Many outlets, many time zones

Today one business time zone decides which day a sale belongs to. With outlets in several countries, **each outlet gets its own time zone**
(a `timezone` column on `outlets`). Times stay in UTC in the database. A report day is then the outlet's own day, and a head-office report
across outlets groups each outlet by its own day. Because the daily summary table is keyed by outlet and day, only the way the day is
worked out changes, not the table.

### f. A rough monthly cost for 10 outlets

These are **order-of-magnitude estimates** from typical published prices for a mid-priced cloud and may be out of date, so check current pricing
before quoting them. They show the shape of the bill, not an offer.

*How much data is that?* A sale is about 150 bytes, a sale line about 80, an audit line about 400 (it carries JSON details). So a year at
10 outlets is roughly 1.2 million sales (0.2 GB), 3.6 million lines (0.3 GB) and 1.6 million audit lines (0.7 GB): about **1.2 GB of data,
2.5 GB with indexes**. Storage is a rounding error; the bill is about availability, not size.

| Item | What it is | Per month (USD) |
|---|---|---|
| Managed PostgreSQL | small instance with a standby for failover, backups and point-in-time recovery | 60 to 150 |
| API containers | two small containers behind a load balancer | 30 to 70 |
| Redis | small managed instance (shared cache and rate limits) | 15 to 40 |
| Web app | static files behind a CDN | 0 to 10 |
| Logs and monitoring | a hosted tier or a small self-run stack | 0 to 50 |
| Backups and archive storage | database backups, archived partitions | 5 to 20 |
| **Total for 10 outlets, today's design plus high availability** | | **about 110 to 340** |
| Kafka, when Phase 3 is reached | a small managed cluster is the largest single item | add 100 to 300 |
| Read replica, when reports need it | one more database instance | add 50 to 120 |

Roughly **a few hundred dollars a month**, which is roughly 0.40 to 1.10 dollars per outlet per day. For comparison, today's free-tier demo (Render and Neon) costs
nothing but is not highly available: one container, a database that pauses when idle, and no standby.

## 13. Microservices

**Candidates**, each with the reason it is worth separating:

| Service | Owns | Why separate |
|---|---|---|
| **Identity & Outlets** | users, roles, permissions, outlets, tokens | It is a security boundary used by everyone. Sign tokens with a key pair (RS256) so other services verify them without calling it. |
| **Catalog & Pricing** | products, outlet assignments, price overrides, status | Read-heavy and cacheable. A merchandising team owns it. |
| **Store Operations** | stock, receipt counters, sales, sale lines, voids | The critical path with the strictest speed and correctness needs. Shardable by outlet. |
| **Reporting** | summary tables, later the warehouse | Read-heavy with different storage. If it fails, tills are unaffected. |
| **Audit** | append-only history | A compliance store that only listens. |
| **Notifications & live updates** | live screen updates, email, SMS | Long-lived connections scale differently. |
| **Sync (offline)** | ingestion of offline sales | Bursts when many tills reconnect. Feeds Store Operations. |

**The order** follows the seams that already exist: Reporting first (read-heavy, already fed by events), then Audit and Notifications, then
Identity, then Catalog. **Store Operations goes last, and stock and sales stay together.**

**Why sales and stock are not split.** A sale must take stock and the receipt number atomically. Splitting them forces a multi-step
"reserve, confirm, release" flow, which makes checkout slower and harder to keep correct. We describe it only as the fallback if a
split is ever forced.

**The sale path makes no calls to other services.** Store Operations keeps its own copy of sellable products and prices, updated from
catalog events, and reads permissions from the token. So tills keep selling when Catalog or Reporting is down.

**How they talk:** a request-response call through a gateway only when an answer is needed immediately; everything else is an event
with its own outbox. Each service has its own database.

**Why not now:** 10 outlets and one small team. Separate deployments, debugging across services and duplicated data cost more than they
return. The modular monolith keeps the same boundaries, so extraction later is mechanical (the strangler-fig approach: build the new
service beside the old code, move traffic across, delete the old code).

## 14. Offline POS

**Policy: offline-first at the store.** The assessment build is online-first with the server as the authority; this is the target design.
Every sale is saved locally first and synced to HQ in the background, even when the internet is fine. That means **one code path**: checkout
never waits for the internet, and there is no risky moment of "switching to offline mode".

### a. Syncing sales to HQ when the internet returns

**What a till stores locally (a PWA with IndexedDB):** a snapshot of sellable products and prices with a version number, current stock, a
cached session (valid up to 12 hours) with its permissions, and an **outbox** of unsent sales.

**One offline sale carries:** a `client_sale_id` (a UUID, which doubles as the idempotency key), the terminal id, the device time, and the
lines with the prices the till used.

**On reconnect:**

1. The till sends its outbox oldest first, in batches, to `POST /outlets/:slug/sync/sales`.
2. The server treats each sale like an online one, with two differences: **a sale that already happened is a fact**, so stock is
   reduced but never below zero, and any shortfall is recorded for a manager to reconcile; a price that differs from today's is flagged
   but the charged price is kept.
3. Each sale is answered *accepted*, *duplicate* or *flagged*, and the till clears it from the outbox. Duplicates are harmless because of
   the idempotency key.
4. Failures retry with growing delays. Then the till pulls the catalog changes since its version number.

**What works offline, and what does not.**

| | Offline | Why |
|---|---|---|
| **Cash sales** | Yes | The money is in the drawer; nothing needs approving. |
| **Card sales** | **No, online only** | The card must be approved at the moment of sale. An offline approval can later be declined, so we do not take the risk. When offline, the till offers cash only. |
| **Voiding a sale** | Only a sale made on the same till and still unsynced | Anything already at HQ is voided online. |
| **Price, product and status changes** | Not made offline | These come from HQ. |

**Receipt numbers offline: temporary numbers that can never clash.** The official receipt sequence (`GUL-000042`) is issued by the server only, so it
can never have a gap or a duplicate. An offline sale gets a **temporary number from a separate series**, for example `GUL-T02-000123` (outlet, terminal,
count), printed on the customer's receipt and marked "provisional". It cannot clash with an official number because the format and the counter are different.
When the sale syncs, the server issues the next official number and stores both. From then on the customer can quote either one, and a return or void
finds the sale by both. The till can also reprint the receipt with the official number.

**Stock offline: sales are deltas, and everything is added up on the server.** Stock is never copied as "the quantity is 5". Every change is an
**operation**: a sale takes away, a void gives back, a manual adjustment adds or removes. So:

- An offline sale syncs as "minus 2 of this product" and is applied to whatever the server holds now, **in addition to** anything else that has happened.
  Sales are facts (the goods already left), so stock never drops below zero; any shortfall is recorded for a manager to reconcile.
- **HQ or a manager setting stock** works the same way: the screen offers "add" or "remove", and an exact count ("stocktake") is turned into a change using the server's
  figure at that moment. It never overwrites the sales still on their way from an offline till.
- **Who may change stock** is a permission (`inventory.manage`). HQ staff need it plus `outlets.access` to work inside an outlet. Each change is audited with who made it.
- **When stock is shown, so is how fresh it is.** An outlet with tills that have unsynced sales shows a "pending offline sales" marker, so a person setting stock
  knows the figure may still move.
- **Consolidation.** Once a till syncs, the server replays its sales in time order and reports anything odd to a manager as a **discrepancy report**: sales that
  took stock below zero, prices that differ from today's (the charged price is kept), and tills that have been offline too long.

**Conflict rules:**

- Sales are append-only, so they cannot conflict.
- Products, prices and status: **HQ wins**; the till treats them as read-only.
- Held carts never leave the till.

**Security:** each terminal is registered and has a device token; the cashier switches users with a local PIN.

**Risks stated honestly:** two tills can sell the last item at the same moment while offline (the discrepancy report handles it); a till that stays
offline for days shows stale prices (a maximum offline duration forces a sync).

### b. POS and KDS working together while offline

**KDS** stands for *Kitchen Display System*: in the F&B original of this brief, the screen in the kitchen that shows the orders the POS sends, so the
cooks can accept and finish them. This build is for clothing retail, where the same idea is any in-store screen that receives work from the till: a
**stockroom pick display** (fetch these items), a **customer-facing display**, or another till. The design below works for all of them, kitchen included.

**Store hub.** A small always-on computer on the store's local network (a mini PC, a Raspberry Pi, or a designated till) runs a message
broker and a small local database (SQLite). Devices find it automatically on the local network, so it needs no internet.

- **Two-way messages.** The POS sends `pick.requested`; the display answers `pick.accepted` and `pick.ready`. This needs a two-way channel
  (WebSocket), unlike the one-way live updates the web app uses.
- **Nothing is lost.** Every message has an id and a per-outlet sequence number, and the hub stores them. A device that reconnects asks for
  everything after its last number.
- **The hub is also the store's local authority while offline.** It keeps one shared stock view across tills (which stops most overselling), and is the
  single, ordered uplink to HQ when the internet returns. It does not issue official receipt numbers; those always come from the server.

**If something fails:**

| Failure | What happens |
|---|---|
| Hub down | Each till works alone with its own outbox and its own temporary receipt numbers; displays fall back to printed pick tickets. |
| Store network down | The same: tills work standalone. |
| Internet down | Nothing changes in the store. Everything queues and syncs later. |

## 15. The ladder in one table

| | **10 outlets, 100k a month** (the brief) | **100 outlets** | **1,000+ outlets** |
|---|---|---|---|
| **Sales rate** | about 2 a second at peak | about 20 a second | hundreds a second |
| **Database** | managed Postgres, standby, backups, replica when needed | replica, PgBouncer, partitions | shard by outlet, warehouse for HQ |
| **API** | 2 containers behind a load balancer | autoscaling containers, separate workers | orchestrated services, per region |
| **Events** | outbox and worker | Kafka | Kafka per domain |
| **Reports** | summary table, shared cache | replica, monthly rollups | warehouse |
| **Shape** | modular monolith | monolith plus extracted Reporting | several services, Store Operations last |
| **Offline** | online-first | store hub and offline sync | offline-first everywhere |

## 16. What we deliberately do not do

- **Not Kafka, microservices or sharding today.** The load does not justify them; the plan shows how to get there without a rewrite.
- **No live push notification centre.** Live screen updates are a nice-to-have; polling plus a "refresh" button is the fallback.
- **Not variants, composite stock, multi-outlet users, partial refunds or a stock ledger.** Documented as future evolution only.

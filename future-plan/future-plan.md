# OutletPOS: How It Grows

> **Status: draft for discussion.** Written to answer the architecture questions in the assessment brief. It becomes
> `docs/ARCHITECTURE.md` (and a PDF) once the open questions at the end are settled.
> Nothing here is built unless the "What we have today" section says so.

## 1. What the brief asks, and where it is answered

| The brief asks | Section |
|---|---|
| How does the design evolve for **10 outlets and 100,000 transactions a month**? Database, reporting, infrastructure, architecture | 3 and 4 |
| How could it become **microservices**? What separates, and why | 5 |
| How does an **offline POS** sync sales to HQ when the internet returns? | 6a |
| How do the **POS and KDS** keep working together while offline? | 6b |

The brief says the build does not need to support this scale; it asks us to explain how it *could*. So each part below has the
same three beats: **what we have today**, **what it becomes**, and **the signal that tells us to change**. We only change when the
signal appears, never because a tool is fashionable.

## 2. What we have today

OutletPOS is a **modular monolith**: one Express API, one PostgreSQL database, one React app, split into modules (auth, outlets,
catalog, inventory, sales, reports, audit) that never read each other's tables.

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
events, module boundaries). What is missing is mostly operations: a second instance, backups and a replica, a message broker.

## 3. The numbers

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

## 4. The scaling plan

### a. Database

Think of it as a ladder. Take the next rung only when its signal shows.

| Rung | What to do | Signal |
|---|---|---|
| **Now** | One PostgreSQL; indexes for every query; constraints; short transactions; row locks. | |
| **Day one in production** | Managed Postgres with automatic backups, point-in-time recovery, a standby for failover, and a restore drill. Target: lose at most minutes of data, be back in under 15 minutes. | Going live. |
| **More API instances** | A connection pooler (PgBouncer) in front of the database. | Connections near the limit. |
| **Reports load the main database** | A read replica for reports, audit and sales lists. Selling and stock changes stay on the primary. A few seconds of lag is fine for a report. | Dashboards slow down tills. |
| **Tables reach tens of millions of rows** | Monthly partitions, audit log first, then sales. Old partitions are archived. Dashboards keep reading the small summary table. | Years at 10 outlets, months at 100. |
| **Hundreds of outlets** | Shard by outlet. Every sale touches exactly one outlet, so it splits cleanly. HQ reports come from a warehouse. | Thousands of sales a second. |

Bigger hardware comes before any distributed trick.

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
| **Database** | Neon free tier | Managed Postgres (section 4a), close to the outlets (for example Singapore or Mumbai) |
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

Redis fixes the first three. The fourth is the **outbox** in section 4d. Anything that writes to the database (audit, summaries) is
already safe on any instance.

### d. How the architecture evolves

```
Phase 1  modular monolith (today)
   ↓  signal: lost events matter, or a second instance
Phase 2  transactional outbox + a separate worker process
   ↓  signal: several consumers or teams
Phase 3  outbox publishes to a message broker; listeners become consumers
   ↓  signal: team or scaling boundaries
Phase 4  extract services one at a time (reporting first)
   ↓  signal: unreliable store networks
Phase 5  offline-first store edge
```

- **Phase 1, today.** Modules own their tables and talk through services or events. Events already carry the shape a broker needs
  (id, type, version, time), so nothing is rewritten later.
- **Phase 2.** Each sale also writes its events to an `outbox` table *in the same transaction*. A relay publishes them, and listeners
  move to a worker process. After this, no event is lost if a process dies, and API containers only serve requests.
- **Phase 3.** The relay publishes to a broker. Listeners become consumers that ignore an event id they have seen. Which broker is an open
  question (see the end).
- **Phase 4.** Extract along existing seams (section 5).
- **Phase 5.** Offline-first (section 6).

## 5. Microservices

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

## 6. Offline POS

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

**Conflict rules:**

- Sales are append-only, so they cannot conflict.
- Stock changes travel as **changes** ("minus 2"), never as a state ("quantity is 5"), so changes from different tills add up correctly.
- Products, prices and status: **HQ wins**; the till treats them as read-only.
- Held carts never leave the till.

**Receipt numbers offline.** Numbers must stay sequential per outlet. The store hub (section 6b) keeps issuing the outlet's numbers over the
store network. If the hub is unreachable, the till uses a labelled temporary number (for example `GUL-T02-OFF-000123`), and HQ assigns the
official number when it syncs. Both are kept.

**Security:** each terminal is registered and has a device token; the cashier switches users with a local PIN.

**Risks stated honestly:** two tills can sell the last item at the same moment while offline (the discrepancy report handles it); a card
payment approved offline by the card terminal can later be declined (a policy decision, see the questions).

### b. POS and KDS working together while offline

In this clothing-retail version, the "KDS" is whatever in-store screen consumes orders: a **stockroom pick display**, a **customer-facing
display**, or another till. (In the F&B original it is the kitchen display.)

**Store hub.** A small always-on computer on the store's local network (a mini PC, a Raspberry Pi, or a designated till) runs a message
broker and a small local database (SQLite). Devices find it automatically on the local network, so it needs no internet.

- **Two-way messages.** The POS sends `pick.requested`; the display answers `pick.accepted` and `pick.ready`. This needs a two-way channel
  (WebSocket), unlike the one-way live updates the web app uses.
- **Nothing is lost.** Every message has an id and a per-outlet sequence number, and the hub stores them. A device that reconnects asks for
  everything after its last number.
- **The hub is also the store's authority while offline.** It issues receipt numbers, keeps one shared stock view across tills (which stops
  most overselling), and is the single, ordered uplink to HQ when the internet returns.

**If something fails:**

| Failure | What happens |
|---|---|
| Hub down | Each till works alone with its own outbox and temporary receipt numbers; displays fall back to printed pick tickets. |
| Store network down | The same: tills work standalone. |
| Internet down | Nothing changes in the store. Everything queues and syncs later. |

## 7. The ladder in one table

| | **10 outlets, 100k a month** (the brief) | **100 outlets** | **1,000+ outlets** |
|---|---|---|---|
| **Sales rate** | about 2 a second at peak | about 20 a second | hundreds a second |
| **Database** | managed Postgres, standby, backups, replica when needed | replica, PgBouncer, partitions | shard by outlet, warehouse for HQ |
| **API** | 2 containers behind a load balancer | autoscaling containers, separate workers | orchestrated services, per region |
| **Events** | outbox and worker | message broker | broker per domain |
| **Reports** | summary table, shared cache | replica, monthly rollups | warehouse |
| **Shape** | modular monolith | monolith plus extracted Reporting | several services, Store Operations last |
| **Offline** | online-first | store hub and offline sync | offline-first everywhere |

## 8. What we deliberately do not do

- **Not a message broker, microservices or sharding today.** The load does not justify them; the plan shows how to get there without a rewrite.
- **No live push notification centre.** Live screen updates are a nice-to-have; polling plus a "refresh" button is the fallback.
- **Not variants, composite stock, multi-outlet users, partial refunds or a stock ledger.** Documented as future evolution only.

---

## Open questions and confusions (remove before the PDF)

**About the document**
1. **One document or two?** The brief wants a single "Architecture Documentation" with the ERD, scaling plan, microservices and offline. Should this
   file stay the scaling and offline part, with the ERD and a short architecture summary added when `docs/ARCHITECTURE.md` is assembled, or should
   it become the whole thing?
2. **Diagrams.** Plain text and tables travel to PDF easily. A proper diagram (phases, the offline flow, the store hub) is much clearer to a reviewer, but
   needs a drawing tool or Mermaid with a render step. Do you want 2 or 3 diagrams, and if so, from Mermaid, or drawn by hand?
3. **Length.** This is about 250 lines. Is that the right size for a reviewer, or should the sections get shorter, with detail moved to an appendix?

**About the technical choices** (you asked to be consulted)
4. **Message broker.** Kafka, or something lighter: Postgres outbox and a worker only, a managed queue (SQS or Google Pub/Sub), or Redis streams? Kafka
   signals ambition; the lighter ones fit 10 outlets better. The old plan said Kafka. Which story do you want to tell?
5. **Redis.** I propose it as the answer to the second API instance (cache, rate limits, permission cache). Agree, or would you rather avoid adding another
   moving part for 10 outlets?
6. **Read replica versus a bigger database.** I put the replica at "dashboards load the primary". Fine, or would you rather say "bigger server first"?
7. **Offline receipt numbers.** Three options: (a) the store hub issues them (my pick), (b) each till gets a pre-reserved block of numbers, (c) temporary
   numbers renamed at sync. Which do you want as the main story?
8. **Card payments offline.** Allow them (the terminal approves offline, with a decline risk), or accept cash only while offline?
9. **Overselling offline.** Policy now: an offline sale is a fact, stock is clamped at zero, and the shortfall goes to a manager. That differs from
   the online rule (reject at zero). Confirm that difference is acceptable to explain.

**About what we built vs what the plan says**
10. **Time zone.** Day boundaries use one business time zone for the whole company. If outlets sit in other countries, the time zone moves onto each
    outlet. Mention it as a growth note?
11. **Data retention.** Receipts and audit lines for how long (a legal requirement in some countries)? I assumed audit hot for 13 months, then archived. Is
    that the right number to state?
12. **The old plan said some things were built that are not**: a live-updates channel (SSE) and a separate "ready" health check. I have written them as future.
    Is that how you want them presented?
13. **Cost.** Do you want a rough monthly cost table for the 10-outlet setup (database, two containers, Redis, CDN)? It reads well to a reviewer but I would be estimating
    cloud prices from memory.

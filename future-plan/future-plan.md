# OutletPOS — Future Plan (documented, not built)
Scaling, architecture evolution, microservices and offline strategy for the assessment's architecture
documentation (deliverables 3–5). It becomes `docs/ARCHITECTURE.md` in milestone M8.

## 1. Scaling plan (10 outlets, 100k tx/month)
**Step 1 — load estimate (FINAL):** 100k/month ≈ 3,300/day ≈ 330/outlet/day ≈ 28/outlet/hour (12h day) ≈ 0.08 sales/s
system-wide, peak ×20 ≈ 2/s. Rows/year: sales 1.2M, sale_items 3.6M, audit_logs ~6M. ~10 queries/sale → ~20 q/s at peak.
Locks are per row (outlet counter, outlet+product stock), held ms, counter taken last → no contention at this load.
Conclusion: current design + one Postgres + 1–2 API instances already handles it; scaling work = reliability,
report speed as history grows, readiness for 100+ outlets.
**Kafka position (FINAL):** Kafka distributes facts *after* commit (outbox → Kafka → reporting/audit/notifications/
warehouse/offline-sync bursts); it never *decides* sales. Sale stays a short Postgres tx with row locks — immediate,
correct answer at the counter, as the brief requires ("wrap in database transaction"). Kafka-first ordering
(partition per outlet) only considered at flash-sale scale where async "processing…" is acceptable.
**Step 2 — database scaling (FINAL), staged by trigger:**
- Built now: indexes matching every query, constraints, short tx, per-row locks; `fillfactor=80` on outlet_inventory and
  outlet_receipt_counters (frequent updates → HOT updates, less bloat); pg_stat_statements + EXPLAIN in review.
- Production day 1: managed Postgres, primary + standby with automatic failover, PITR (WAL archiving) + daily snapshots,
  tested restores; target RPO ≈ minutes, RTO < 15 min.
- Trigger "2+ API instances / connections near max": PgBouncer (transaction pooling) in front of Postgres.
- Trigger "reports/dashboards load the primary": read replica; Sequelize `replication {read, write}`; reports, audit,
  sales lists → replica (seconds of lag OK); sale/void/stock writes + checks → primary only.
- Trigger "tables in tens of millions of rows" (~years at 10 outlets, months at 100+): monthly RANGE partitions on
  audit_logs first, then sales/sale_items (sale_items gets sales_date); partition pruning for date filters; uniqueness note:
  partitioned UQ must include the partition key → receipt uniqueness kept by counter + UQ(outlet_id, receipt_no, sales_month).
- Retention: detach old partitions → archive/warehouse; audit hot 13 months; daily summary kept forever (small).
- Vertical scaling before anything distributed.
- Far future (hundreds of outlets, thousands tx/s): shard by outlet_id (Citus or app routing) — every sale tx touches
  one outlet only, so it shards cleanly; cross-outlet HQ reporting moves to the warehouse.
**Step 3 — reporting performance (FINAL; summary table built now, user-confirmed; doc states it was built up front
deliberately: nearly free from the event design, report cost independent of sales volume):**
- Principle: reports must never slow the tills; read pre-aggregated data, not raw sale_items.
- Built now: `outlet_daily_product_sales` read model (≈ outlets × products sold per day ≈ 1k rows/day ≈ 365k/yr vs
  3.6M sale_items/yr), kept fresh within ms by the sale.completed/voided listener (recompute, idempotent), rebuild CLI,
  BUSINESS_TZ days, COMPLETED only. Revenue by outlet = SUM(revenue) by outlet over date range; top 5 = window over
  SUM(quantity) per outlet. Extra IX(sales_date) for cross-outlet ranges. Report endpoints validate max range (366 days).
- **Built now (user decision): dashboard/report cache.** `CacheService` interface (get/set/del/delByTag/wrap) with an
  in-memory implementation (`lru-cache`: TTL + max entries, bounded memory) selected by config; Redis implementation
  later behind the same interface. Cached: revenue-by-outlet, top-products, outlet summary — key = report + params +
  scope, tagged by outlet. TTL: ranges incl. today 60 s, past-only ranges 1 h. Eviction: sale.completed/voided listener
  deletes that outlet's tags. Real data on demand: `?fresh=yes` bypasses + repopulates (UI "Refresh" button; rate-limited);
  response meta `{cached, generated_at}` → UI shows "updated 20 s ago". Never cached: POS catalog/stock, sales list,
  receipts, inventory (must be exact). Client side: TanStack Query staleTime 30 s + refetch on SSE events.
- Stage 1 (scale): same cache moved to Redis; today's ranges TTL ~30 s (live dashboard
  still refreshes via SSE), past-only ranges cached long (history is immutable; a late void triggers eviction via event).
- Stage 2: reports, audit, exports on the read replica.
- Stage 3: monthly rollup table fed the same way for year/multi-year views; large CSV exports as async jobs (queue →
  file → download link).
- Stage 4: CDC (Debezium) → Kafka → columnar warehouse (ClickHouse/BigQuery) for ad-hoc BI and long history; OLTP stays lean.
- Trade-off stated: read model is eventually consistent (ms); receipts and sales list are always exact (primary).
  Why listener-fed table over materialized views: incremental per outlet-day vs full periodic refresh + staleness.
**Step 4 — infrastructure (FINAL):**
- Now: docker-compose locally; free-tier deploy (Render API container + Neon Postgres + static frontend).
- Production for 10 outlets: frontend on CDN; ≥2 stateless API containers behind a load balancer (HA + rolling deploys);
  `/health` (liveness) + `/ready` (DB reachable); managed Postgres (step 2); region near outlets (e.g. Singapore/Mumbai).
- Statelessness audit — in-process today, breaks with a 2nd instance: SSE client registry, permission cache, stream
  tickets, rate-limit counters, EventEmitter (listeners run only on the instance that made the sale). Fix with **Redis**:
  pub/sub fan-out for SSE + cache-invalidation broadcast, tickets in Redis with TTL, Redis rate-limit store. DB-writing
  listeners (audit, summary) are fine on any instance. Trigger: second API instance.
- CI/CD (GitHub Actions): lint, typecheck, tests with a Postgres service container (incl. concurrency suite), build +
  push images, deploy; migrations as a separate release step (not on every boot), expand→migrate→contract for zero downtime.
- Observability: pino JSON logs with request_id, user_id, outlet_id; Prometheus metrics (HTTP p95, checkout tx duration,
  409 rate, DB pool usage, listener failures, replication lag); OpenTelemetry traces; Grafana dashboards; alerts
  (checkout p95 > 500 ms, 5xx rate, lag, disk).
- Security: TLS everywhere, edge rate limiting/WAF, secrets manager + JWT secret rotation, least-privilege DB roles
  (app user without DDL, separate migration user), encrypted backups.
- Growth (100+ outlets): container orchestration (ECS/Kubernetes) with autoscaling on latency/CPU; separate **worker**
  process for event listeners (outbox → Kafka consumers) so API pods only serve HTTP; managed Kafka; multi-AZ.
- Cost note: 10 outlets fit on a small managed DB + 2 small containers + small Redis.
**Real-time (FINAL):** SSE only (M5b, nice-to-have); fallback = TanStack Query 30 s polling + Refresh button.
No Socket.IO, no stored notification centre (future evolution). WebSockets appear only in the offline POS↔display hub (docs).
**Step 5 — architectural evolution (FINAL):**
- Phase 1 (built): **modular monolith** — modules own their tables (identity: users/roles/permissions/user_tokens;
  catalog: products/outlet_products; store-ops: outlet_inventory/counters/sales/sale_items; reporting: daily summary;
  audit: audit_logs; outlets: outlets). Rule: a module never queries another module's tables — calls its service or
  reacts to its events. Known shortcut stated honestly: reporting recompute reads sales tables (OK in one DB; when
  extracted it builds from event payloads). Versioned, Kafka-shaped event envelope from day 1.
- Phase 2 (trigger: lost events unacceptable / 2nd instance): **transactional outbox** table written in the same tx;
  relay publishes to the bus; listeners move to a separate **worker** process.
- Phase 3 (trigger: multiple consumers/teams): outbox relay → **Kafka**; listeners become consumer groups with
  idempotency by event_id; schema registry / versioned contracts.
- Phase 4 (trigger: team or scaling boundaries): **strangler-fig extraction** behind an API gateway — Reporting first
  (read-heavy, already event-fed), then Notification/Audit, Identity (security boundary, SSO), Catalog; Store Operations
  (sales + inventory) last and together. Details in the Microservices section.
- Phase 5: **offline-first edge** — PWA POS + outlet hub syncing through a sync API (Offline section).
- Each phase is reversible and driven by measured triggers, not by fashion.
## 2. Microservices (FINAL)
| service | owns | why separate |
|---|---|---|
| Org & Identity | outlets, users, roles, permissions, tokens | security boundary, used by all, SSO later; switch JWT to RS256 so services verify tokens locally |
| Catalog & Pricing | products, outlet assignments, overrides, status | read-heavy, cacheable, merchandising team owns it |
| Store Operations | inventory, receipt counters, sales, sale items, voids | the critical path: one DB transaction, strictest SLA, shardable by outlet_id |
| Reporting | daily/monthly read models (→ warehouse) | read-heavy, different storage, its failure never touches tills |
| Audit | append-only audit store | compliance, write-only consumer of all events |
| Realtime & Notification | SSE/WebSocket fan-out, email/SMS | long-lived connections scale differently |
| Sync (offline) | offline batch ingestion, idempotency | burst traffic on reconnect, feeds Store Operations |
- Sale path has **no synchronous calls to other services**: Store Ops keeps a local projection of sellable products +
  prices (fed by catalog events) and reads permissions from the token → tills keep selling even if Catalog/Reporting are down.
- Communication: REST via API gateway only where an immediate answer is needed; everything else async via Kafka
  (outbox per service, consumers idempotent by event_id, versioned schemas). DB per service.
- Why sales + inventory stay together: splitting needs a saga (reserve stock → confirm sale → release on failure) and
  makes checkout slower and harder to keep correct; described as the forced-split fallback only.
- Cross-cutting: API gateway (routing, token check, rate limit), service discovery (k8s), distributed tracing (OTel).
- Why not now: 10 outlets, one small team → operational cost (deploys, debugging, data duplication) outweighs benefits;
  modular monolith keeps the same boundaries so extraction is mechanical (strangler-fig, Reporting first).
## 3. Offline POS (FINAL)
**Policy: offline-first at store level (doc target; the assessment build itself is online-first, server authoritative).**
Every sale is written locally first (till → store hub over LAN, or till's own IndexedDB if hub unreachable) and synced to
HQ in the background even when online → one code path, checkout never waits on the internet, no risky
"switch to offline" moment. Hub = store's local source of truth; HQ = company-wide source of truth.
Local DBs: till (PWA) = IndexedDB via **Dexie** (RxDB if built-in replication wanted; SQLite-WASM/OPFS alternative);
native/Electron till = SQLite; **hub = SQLite (WAL mode)**. Stored locally: catalog snapshot + version, stock view,
sales outbox, receipts, held carts, sync cursor.
Sync rules: push (outbox, idempotent by client_sale_id) + pull (catalog/price deltas by version cursor);
**sync operations, not states** — stock changes travel as deltas ("−2"), never "quantity = 5", so concurrent changes merge;
sales are append-only (no conflicts); products/prices/status: HQ wins (read-only locally); held carts stay local.
a. Sync to HQ:
- POS = installable PWA: service worker caches the app; IndexedDB (Dexie) holds catalog snapshot (sellable products,
  prices, outlet stock, version), session + permissions snapshot, and an **outbox** of offline sales.
- Offline auth: registered terminal (terminal_id + device token); cached session valid ≤ 12 h; cashier switch by local PIN.
- Offline sale: `client_sale_id` (UUID = idempotency key), terminal_id, device time, lines with snapshot prices; local
  snapshot stock decremented (same terminal can't oversell; cross-terminal can). Payment: cash, or card terminal's own
  offline approval — risk stated.
- Receipt numbers offline: preferred = outlet hub keeps issuing the outlet's sequence over LAN (see b), server counter
  fast-forwarded on sync; fallback (hub down) = terminal-scoped offline receipt `GUL-T02-OFF-000123`, official number
  assigned at sync, both stored. Alternative noted: per-terminal pre-reserved number blocks.
- Sync: on reconnect flush outbox oldest-first in batches → `POST /outlets/:outletSlug/sync/sales`; per sale idempotent on
  UQ(client_sale_id); processed like an online sale except **sales are facts** (goods already left): stock deducted with
  clamp at 0, shortage written to `stock_discrepancies` for manager reconciliation; price differences vs current price
  flagged, charged price kept; `source=OFFLINE`, `occurred_at` (device) + `received_at` (server). Response per sale:
  accepted / duplicate / flagged → client clears outbox entries. Exponential backoff, Background Sync API; then pull
  catalog delta (updated since version).
- Doc-only schema: terminals, stock_discrepancies; sales.source, client_sale_id UQ, terminal_id, occurred_at,
  received_at, offline_receipt_code.
- Policy: max offline duration, offline banner on POS, manager report of flagged items.
b. POS ↔ KDS / in-store displays while offline (retail: stockroom pick display, customer-facing display, other tills):
- **Outlet edge hub** on the store LAN (mini PC / Raspberry Pi / designated till): WebSocket (or MQTT) broker + SQLite;
  discovered via mDNS (`outletpos-hub.local`) or fixed IP; works with no internet.
- Two-way messages (why WebSocket here, unlike SSE): POS → `pick.requested` / `order.created`; display → `pick.accepted`,
  `pick.ready` acks back; every message has an id + per-outlet sequence; hub persists them so reconnecting devices
  replay what they missed.
- Hub is also the outlet's offline authority: issues receipt numbers, keeps a shared stock view across tills (prevents
  cross-till overselling), and is the single ordered uplink that syncs to HQ when internet returns.
- Failure modes: hub down → each POS runs standalone with its own outbox + terminal receipts, displays fall back to
  printed pick tickets; LAN down → standalone. Devices authenticate to the hub with device tokens.
## 4. Future evolution
Size/colour variants, recipe-style composite stock, multi-outlet users, server-side parked
orders, payment gateway lifecycle, partial refunds, stock movements ledger.


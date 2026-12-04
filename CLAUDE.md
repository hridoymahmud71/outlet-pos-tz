# OutletPOS

Senior technical assessment: a multi-outlet **clothing retail** POS. HQ manages the master catalog, outlets, pricing and reports; each outlet sells from its own stock.
Brief: `../assignment/Senior Technical Assessment_ POS 2026.pdf` (written for F&B; README maps brief terms → ours: menu → catalog, menu item → product).

## Sources of truth (read before changing anything)
- `plan/current-plan.md` (local only, git-ignored; may be absent in a clone): what we build (schema, RBAC, API, sale flow, events, frontend, build order M0–M8).
- `business-logic/`: **shareable** business rules (`business-logic.md`) and implementation plan (`current-implementation.md`). Keep in sync with the local plan, minus anything private.
- `business-logic/ARCHITECTURE.md`: the architecture document (deliverable): Part A is the system as built, Part B is documented-only strategy (scaling, microservices, offline POS). Never implement from Part B unless asked. Keep it a clean deliverable: open questions go in chat, never in the file.
- `schema-design/`: `schema.sql` + `indexing.sql` (validated DDL), `schema.md`, `dbdiagram.dbml` → public ERD https://dbdiagram.io/d/6b0fc4136693da12cf1c8434

## Workflow
- Work milestone by milestone and check with the user before moving on. The user plans in small steps.
- Decision changed? Update `plan/current-plan.md` and, if it's shareable, `business-logic/` in the same step. Schema changed? Update all four `schema-design/` files and remind the user to re-paste `dbdiagram.dbml` into dbdiagram.io.
- Commit, branch or merge only when asked; **after committing, always push the branch to `origin`** (no local-only work). Conventional commits (`feat(sales): …`).
- Git flow: init commit on `main`, then two integration branches: **`backend-dev`** (backend and repo work) and **`frontend-dev`** (frontend work, created when M6 starts). Work on `<project>-<type>/<name>` branched from the integration branch of its project: project = `backend` | `frontend` (`repo` for root/docs-only work, branched from `backend-dev`), type = `feature` | `bugfix` | `quickfix`, name kebab-case (e.g. `backend-feature/m1-database`, `frontend-bugfix/cart-total`) → merge into that integration branch with `--no-ff` → user tests locally → **from 2026-12-04 Claude merges every finished update into `main` (`--no-ff`) after the integration merge and pushes it**, only once the checks pass (build, lint/typecheck, tests). The user later re-branches `backend-dev` and `frontend-dev` from `main`, so `main` must always hold the latest work. Never commit work directly on `main`, `backend-dev` or `frontend-dev`: use a work branch, then merge. Work only in the main folder `outlet-pos-tz`; no extra git worktrees.
- **No AI attribution, ever:** no `Co-Authored-By` trailer, no Claude author/committer, no "Generated with" lines in commits, merges, tags or PRs. Commits use the user's own git identity.
- Never commit `.env`. Only `.env.example` is tracked. Never print secrets.
- Local dev: native PostgreSQL 18 on port **5433** (inspected via pgAdmin), DB `db_techzu_test`, user `postgres`. Docker / docker-compose comes later (M7).
- Verify before reporting done: backend `npm run typecheck && npm run build`, frontend `npm run build && npm run lint`, and actually run what you changed.

## Layout
`backend/` Express + TS API · `frontend/` React + TS (Vite) · `schema-design/` · `business-logic/` · `docs/` · `plan/` (local only).
Each project has its own `CLAUDE.md`, `README.md`, `.env.example`, `.gitignore`.

## Cross-cutting rules
- API JSON is **snake_case**, under `/api/v1`. Envelope: `{status, message, data?, meta?}`; errors `{status, message, errors?}`.
- URLs use **slugs** (outlets, products, roles, `users.username`); integer ids stay internal.
- Outlets and products are **never deleted**: they change `status`. History must stay readable.
- Money is `NUMERIC(12,2)` in the DB and integer cents in code. Never floats.
- Keep scope honest: anything beyond the brief must be in the plan's tiers (R/A/N). Ask before adding new features.

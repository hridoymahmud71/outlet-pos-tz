# OutletPOS

Multi-outlet clothing retail POS: HQ manages the master catalog and outlets; each outlet has its own prices, stock and sales.
Stack: PostgreSQL · Express · Node.js · React (TypeScript throughout).

> Status: the database is in place (migrations, models, seed and demo data); the backend and frontend run and report health. The API modules come next. The full README (API, architecture, scaling, live URL) comes in milestone M8.

| Folder | Contents |
|---|---|
| [`backend/`](./backend) | Express + TypeScript + Sequelize API |
| [`frontend/`](./frontend) | React + TypeScript (Vite) app |
| [`schema-design/`](./schema-design) | Schema SQL, indexes, table reference, DBML · [public ERD](https://dbdiagram.io/d/6b0fc4136693da12cf1c8434) |
| [`business-logic/`](./business-logic) | Business rules, implementation plan and [`ARCHITECTURE.md`](./business-logic/ARCHITECTURE.md) (design, scaling, microservices, offline) |

## Local setup

**Requirements:** Node.js 20+ (tested on 22), PostgreSQL 15+ (tested on 16 and 18), pgAdmin.
Docker comes later.

### 1. Database (pgAdmin)
1. In pgAdmin, connect to your local server: **Servers → Register → Server**, host `localhost`, port `5432` (some installs use `5433`; check the server's Properties → Connection), user `postgres`, plus your password.
2. Right-click **Databases → Create → Database…**, name it `db_techzu_test`.
3. That's all in pgAdmin. The backend creates the tables itself through migrations (step 2). You can browse them afterwards under **db_techzu_test → Schemas → public → Tables**.

### 2. Backend
```powershell
cd backend
copy .env.example .env
```
Edit `.env`:
- `DB_PASSWORD`: your Postgres password, the same one you use in pgAdmin.
- `JWT_SECRET`: at least 32 characters. Generate one with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.
- `DEMO_USER_PASSWORD`: any password of 8+ characters, shared by all demo users.

```powershell
npm install
npm run migrate:up     # creates the 15 tables, indexes, permissions and Super Admin role
npm run seed:demo      # demo outlets, products, stock and users (see below)
npm run dev
```
The API runs on http://localhost:4000. Check http://localhost:4000/api/v1/health:
- **200** with `"database": "up"` when the database is reachable.
- **503** with `"database": "down"` when it isn't. The API keeps running so you can see the problem.

API docs (Swagger UI): http://localhost:4000/api-docs

If `.env` is missing or invalid, the API refuses to start and lists what's wrong.

### 3. Frontend
```powershell
cd frontend
npm install
npm run dev
```
Open http://localhost:5173. The page shows **Frontend / API / Database** as up or down.
In development, Vite forwards `/api` requests to the backend (`VITE_API_PROXY_TARGET`, default `http://localhost:4000`), so no CORS setup is needed locally.

## Demo data
`npm run seed:demo` loads a small chain you can log in to:

| Outlet | Status | Highlights |
|---|---|---|
| Gulshan `GUL` | ACTIVE | all 12 products; one at the low-stock threshold, one out of stock, one in clearance |
| Dhanmondi `DHN` | ACTIVE | 8 products, 2 with outlet-specific prices |
| Uttara `UTR` | UPCOMING | stock pre-loaded, not open yet |

**Demo users.** They all share the `DEMO_USER_PASSWORD` you set; emails are `<username>@outletpos.test`.

| Username | Scope | Role |
|---|---|---|
| `admin` | HQ | Super Admin |
| `merchandiser` | HQ | Merchandiser (catalog + reports) |
| `gulshan-manager` · `dhanmondi-manager` | outlet | Outlet Manager |
| `gulshan-cashier` | Gulshan | Cashier |
| `dhanmondi-salesman` | Dhanmondi | Salesman (same permissions as Cashier, different name) |

- Reseed from scratch: `npm run seed:demo -- --reset`.
- Create a real admin: `npm run admin:create -- --name "…" --email … --username …`.
- Details are in the [backend README](./backend/README.md#database).

## Scripts

| Where | Command | Does |
|---|---|---|
| backend | `npm run dev` | API with auto-reload (tsx) |
| backend | `npm run build` / `npm start` | compile to `dist/` / run the compiled API |
| backend | `npm run typecheck` | TypeScript check only |
| backend | `npm run migrate:up` / `migrate:down` | apply / undo database migrations |
| backend | `npm run seed:demo` | load demo data (`-- --reset` to reseed) |
| backend | `npm run seed:demo-sales` | add demo sales so the dashboard has data (needs `seed:demo`) |
| backend | `npm run seed:demo-audit` | fill the audit log from the demo data (run last) |
| backend | `npm run admin:create` | create a Super Admin user |
| frontend | `npm run dev` | Vite dev server on port 5173 |
| frontend | `npm run build` | type-check and production build to `dist/` |
| frontend | `npm run lint` | ESLint |

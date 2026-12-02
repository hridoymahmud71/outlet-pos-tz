# OutletPOS

Multi-outlet clothing retail POS: HQ manages the master catalog and outlets; each outlet has its own prices, stock and sales.
Stack: PostgreSQL · Express · Node.js · React (TypeScript throughout).

> Status: boilerplate. Backend and frontend run and report health. Full README (API, architecture, scaling, live URL) comes in milestone M8.

| Folder | Contents |
|---|---|
| [`backend/`](./backend) | Express + TypeScript + Sequelize API |
| [`frontend/`](./frontend) | React + TypeScript (Vite) app |
| [`schema-design/`](./schema-design) | Schema SQL, indexes, table reference, DBML · [public ERD](https://dbdiagram.io/d/6b0fc4136693da12cf1c8434) |
| [`business-logic/`](./business-logic) | Business rules and implementation plan |
| [`future-plan/`](./future-plan) | Scaling, microservices, offline strategy |

## Local setup

**Requirements:** Node.js 20+ (tested on 22), PostgreSQL 15+ (tested on 16 and 18), pgAdmin.
Docker comes later.

### 1. Database (pgAdmin)
1. In pgAdmin, connect to your local server: **Servers → Register → Server**, host `localhost`, port `5432` (some installs use `5433`; check the server's Properties → Connection), user `postgres`, plus your password.
2. Right-click **Databases → Create → Database…**, name it `db_techzu_test`.
3. Optional for now: select `db_techzu_test`, open **Tools → Query Tool**, open [`schema-design/schema.sql`](./schema-design/schema.sql) and run it, then do the same with [`indexing.sql`](./schema-design/indexing.sql).
   Later the backend applies the schema itself through migrations.

### 2. Backend
```powershell
cd backend
copy .env.example .env
```
Edit `.env`:
- `DB_PASSWORD`: your Postgres password, the same one you use in pgAdmin.
- `JWT_SECRET`: at least 32 characters. Generate one with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.

```powershell
npm install
npm run dev
```
The API runs on http://localhost:4000. Check http://localhost:4000/api/v1/health:
- **200** with `"database": "up"` when the database is reachable.
- **503** with `"database": "down"` when it isn't. The API keeps running so you can see the problem.

If `.env` is missing or invalid, the API refuses to start and lists what's wrong.

### 3. Frontend
```powershell
cd frontend
npm install
npm run dev
```
Open http://localhost:5173. The page shows **Frontend / API / Database** as up or down.
In development, Vite forwards `/api` requests to the backend (`VITE_API_PROXY_TARGET`, default `http://localhost:4000`), so no CORS setup is needed locally.

## Scripts

| Where | Command | Does |
|---|---|---|
| backend | `npm run dev` | API with auto-reload (tsx) |
| backend | `npm run build` / `npm start` | compile to `dist/` / run the compiled API |
| backend | `npm run typecheck` | TypeScript check only |
| frontend | `npm run dev` | Vite dev server on port 5173 |
| frontend | `npm run build` | type-check and production build to `dist/` |
| frontend | `npm run lint` | ESLint |

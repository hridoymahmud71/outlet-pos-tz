# OutletPOS — Backend

Express + TypeScript + Sequelize API on PostgreSQL. Currently boilerplate: configuration, error handling and a health endpoint.

## Setup
```powershell
copy .env.example .env    # then fill DB_PASSWORD and JWT_SECRET
npm install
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
| `DB_PORT` | `5432` | |
| `DB_NAME` | — required | `db_techzu_test` |
| `DB_USER` | — required | e.g. `postgres` |
| `DB_PASSWORD` | empty | your Postgres password |
| `DB_SSL` | `false` | `true` for hosted Postgres (e.g. Neon) |
| `DB_POOL_MAX` | `20` | max DB connections per process |
| `ALLOWED_ORIGINS` | `http://localhost:5173` | comma-separated frontend origins (CORS) |
| `JWT_SECRET` | — required | at least 32 characters |

## CORS
- **Local dev:** the frontend dev server forwards `/api` to the API, so the browser only talks to one origin and there's nothing to configure.
- **Deployment:** set `ALLOWED_ORIGINS` to the exact frontend URL(s), for example `https://outletpos.vercel.app`. That means scheme + host, plus a port if it isn't the default. A trailing slash is fine.
  - Any origin not on the list gets no CORS headers, so the browser blocks it. Forgetting the live frontend URL here is the usual cause of "blocked by CORS policy".
- Preflights allow `Content-Type`, `Authorization` and `Idempotency-Key`, and browsers cache them for 10 minutes. Cookies aren't used (bearer tokens), so credentials stay off.

## Scripts
| Command | Does |
|---|---|
| `npm run dev` | run with auto-reload (tsx watch) |
| `npm run build` | compile to `dist/` |
| `npm start` | run the compiled API |
| `npm run typecheck` | TypeScript check only |
| `npm run format` | Prettier |

## Structure
```
src/
  app.ts               Express app: security headers, CORS, JSON, routes, 404, error handler
  server.ts            starts HTTP server, connects DB, graceful shutdown
  routes.ts            mounts module routers
  config/              env (validated), database (Sequelize), cors
  constants/           route paths (/api/v1/...)
  middlewares/         asyncHandler, notFound, errorHandler
  modules/<name>/      <name>.route.ts · .controller.ts · .service.ts · .repository.ts · .validation.ts
  types/               response envelope types
```
Responses use one envelope: `{ status, message, data?, meta? }`, and errors are `{ status, message, errors? }`.
Planned modules: auth, users, roles, outlets, products, outlet products, inventory, sales, reports, audit. The API reference will be in the root README.

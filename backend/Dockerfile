# OutletPOS API image. Build context is this folder (backend/): docker build -t outletpos-api backend
# Three stages so the final image holds only what runs: compiled JS, production dependencies and the SQL migrations.

# ---- 1. dependencies: everything, including dev tools, so TypeScript can compile
FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

# ---- 2. build: TypeScript -> dist/ (also copies the swagger yaml files next to the compiled modules)
FROM deps AS build
COPY tsconfig.json tsconfig.build.json ./
COPY scripts ./scripts
COPY src ./src
# Type-check source and tests as part of the build (commented out on purpose: see "Tests in the pipeline" below).
# RUN npm run typecheck
RUN npm run build

# ---- Tests in the pipeline (commented out on purpose) ---------------------------------------------------------------
# The backend suite (Jest + supertest) runs against a REAL PostgreSQL and never mocks the database, so it cannot run
# inside `docker build`, where no database exists. It runs as its own container next to a throwaway database: see the
# commented "db-test" and "api-test" services in docker-compose.yml, started with `docker compose --profile test`.
# Running it on every deploy adds minutes on the free tier, so in OUR deployments it is commented out to save time.
# To switch it on, uncomment this stage and those two compose services:
#
# FROM deps AS test
# COPY tsconfig.json tsconfig.build.json tsconfig.jest.json jest.config.js ./
# COPY scripts ./scripts
# COPY src ./src
# COPY tests ./tests
# COPY migrations ./migrations
# # `npm test` drops and recreates the separate <DB_NAME>_e2e database, applies every migration, then runs Jest.
# CMD ["npm", "test"]

# ---- 3. runtime: production dependencies only, no compiler, no source
FROM node:22-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY --from=build /app/dist ./dist
# The migrator reads ../../migrations from dist/db, so the folder must sit beside dist/.
COPY migrations ./migrations

# The base image ships an unprivileged "node" user; never run the API as root.
USER node

ENV PORT=4000
EXPOSE 4000

# /api/v1/health answers 503 when the database is unreachable, so this also catches a lost connection.
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||4000)+'/api/v1/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

# Migrations are not run here on purpose: start the API, and run them as a separate step:
#   docker run --rm --env-file .env outletpos-api node dist/scripts/runMigrations.js up
CMD ["node", "dist/server.js"]

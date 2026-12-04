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
RUN npm run build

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

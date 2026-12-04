# OutletPOS web image. Build context is this folder (frontend/): docker build -t outletpos-web frontend
# Stage 1 builds the static site with Node; stage 2 serves it with nginx. No Node in the final image.

# ---- 1. build
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .

# ---- Tests in the pipeline (commented out on purpose) ---------------------------------------------------------------
# The whole frontend suite runs here with no database or browser: lint, then Vitest (unit + integration with a mocked
# API). It passes on every merge to main, but running it inside every image build adds minutes to each deploy on the
# free tier, so in OUR deployments these lines are commented out to save time. Uncomment them and the image build fails
# whenever a test or a lint rule fails, which is how a CI pipeline would use this file. Same commands as locally:
#   npm run lint   and   npm test
# RUN npm run lint
# RUN npm test

# Vite reads these while building, so they end up inside the JavaScript bundle (public to every visitor):
# never pass a secret here.
#   VITE_API_BASE_URL  empty = call /api on the same origin (nginx proxies it, see nginx.conf.template).
#                      Set it to the API origin (https://api.example.com) when the API is hosted separately.
#   VITE_DEMO_PASSWORD demo only: lists the seeded demo accounts on the login page. Leave empty otherwise.
ARG VITE_API_BASE_URL=
ARG VITE_DEMO_PASSWORD=
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL \
    VITE_DEMO_PASSWORD=$VITE_DEMO_PASSWORD
RUN npm run build

# ---- 2. serve
FROM nginx:1.27-alpine AS runtime

# Files in /etc/nginx/templates are run through envsubst at start, so the API address is runtime config.
COPY nginx.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/dist /usr/share/nginx/html

# Where /api/ is forwarded. Override at run time: -e API_UPSTREAM=http://api:4000
ENV API_UPSTREAM=http://api:4000
# Docker's built-in DNS. Change it on a platform with another resolver.
ENV DNS_RESOLVER=127.0.0.11
EXPOSE 80

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1/healthz || exit 1

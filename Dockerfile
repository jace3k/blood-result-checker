# syntax=docker/dockerfile:1
#
# The app as static files on a small static server. Node builds, a stock Caddy
# serves; there is no backend and nothing leaves the user's device. TLS and the
# certificate belong to the server's shared edge (docker/edge/).

# --------------------------------------------------------------------- build -
FROM node:24-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci --no-audit --no-fund
COPY . .
# Type-checks, copies the Tesseract files from node_modules, then bundles.
RUN npm run build

# ------------------------------------------------------------------- runtime -
FROM caddy:2-alpine AS runtime
COPY --from=build /app/dist /srv
COPY docker/app.Caddyfile /etc/caddy/Caddyfile

# Plain HTTP only, and only on the shared network: the edge terminates TLS.
EXPOSE 80

HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1/ || exit 1

# syntax=docker/dockerfile:1

# ── Builder ──────────────────────────────────────────────────────────────────
# Full workspace: install everything, build web + server, then produce a
# self-contained production install for the server package.
# debian-slim (glibc), not alpine (musl): chdman (CHD conversion) ships only
# native binaries, no WASM port exists — a musl build risked the exact
# prebuilt-binary mismatch already hit once with better-sqlite3 below. On
# glibc, better-sqlite3 also gets a prebuilt binary instead of compiling.
FROM node:20-slim AS builder

# debian-slim ships no compiler toolchain at all (same reason alpine
# needed its own python3/make/g++ below, before the glibc switch) — kept
# as a fallback here even though glibc prebuilds are expected to cover
# better-sqlite3/chdman, since a missing prebuild for some arch/Node ABI
# combination would otherwise fail `pnpm install` outright with no way to
# compile from source instead.
RUN apt-get update \
    && apt-get install -y --no-install-recommends python3 make g++ \
    && rm -rf /var/lib/apt/lists/*

RUN corepack enable
WORKDIR /app

# Copy manifests + lockfile first so `pnpm install` is cached across source
# edits.
COPY pnpm-workspace.yaml pnpm-lock.yaml package.json ./
COPY packages/shared/package.json packages/shared/
COPY apps/web/package.json apps/web/
COPY apps/server/package.json apps/server/
RUN pnpm install --frozen-lockfile

# Build the web bundle and the server bundle (tsup inlines packages/shared and
# keeps runtime deps external).
COPY . .
RUN pnpm -r run build

# Flat, production-only node_modules for the server (includes the
# better-sqlite3/chdman native binaries, excludes tsup/vitest/typescript/
# @flemarr/shared).
RUN pnpm --filter @flemarr/server deploy --prod /prod

# ── Runtime ──────────────────────────────────────────────────────────────────
# Only the built artifacts and production deps. No pnpm, no source, no compilers.
FROM node:20-slim AS runtime

# Shown in the startup log; the release workflow passes the version tag.
ARG APP_VERSION=dev

WORKDIR /app
ENV NODE_ENV=production \
    PORT=3000 \
    FLEMARR_DATA_DIR=/data \
    FLEMARR_TEMP_DIR=/tmp/flemarr \
    WEB_ROOT=/app/web \
    APP_VERSION=$APP_VERSION

COPY --from=builder /prod/node_modules ./node_modules
COPY --from=builder /app/apps/server/dist ./dist
COPY --from=builder /app/apps/web/dist ./web

# Persist the SQLite DB / DAT cache under a volume, owned by the non-root user.
RUN mkdir -p /data && chown -R node:node /data
VOLUME /data

# Scratch space: files staged for a browser download and the chdman scratch
# dirs, whole disc images at a time. Created and chowned BEFORE the VOLUME,
# like /data: a named volume mounted on a path the image owns inherits that
# ownership, where one mounted on a path the image does not know stays
# root:root and the server (UID 1000) cannot write in it.
RUN mkdir -p /tmp/flemarr && chown -R node:node /tmp/flemarr
VOLUME /tmp/flemarr

USER node
EXPOSE 3000

# Lets Docker, Portainer and Uptime Kuma tell a hung server from a running
# one. The slim image has no curl: Node's own fetch does the request.
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 3000) + '/api/health').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"

CMD ["node", "dist/index.js"]

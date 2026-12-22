# Rivaro API — portable production image.
# Build context is the REPO ROOT (so the pnpm workspace + shared package resolve):
#   docker build -f apps/api/Dockerfile -t rivaro-api .
#
# The API runs through `tsx` (a TypeScript runtime) rather than a compiled
# bundle: the shared workspace package is published as TS source, so running it
# directly is the simplest correct option and avoids a brittle cross-package
# build step. tsc still gates types via `pnpm typecheck` in CI.

FROM node:20-slim AS base
ENV PNPM_HOME=/pnpm
ENV PATH="$PNPM_HOME:$PATH"
# OpenSSL + CA certs are required by Prisma's query engine (build + runtime).
RUN apt-get update -y \
  && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*
RUN corepack enable
WORKDIR /app

# ---- Install deps for the API and its workspace dependency only -------------
FROM base AS deps
# All manifests are needed so the frozen lockfile validates against the workspace,
# but only @rivaro/api (and its deps, via `...`) actually get their packages installed.
COPY pnpm-workspace.yaml pnpm-lock.yaml package.json tsconfig.base.json ./
COPY packages/shared/package.json ./packages/shared/
COPY apps/api/package.json ./apps/api/
COPY apps/web/package.json ./apps/web/
RUN pnpm install --frozen-lockfile --filter "@rivaro/api..."

# ---- Build: generate the Prisma client ---------------------------------------
FROM deps AS build
COPY packages/shared ./packages/shared
COPY apps/api ./apps/api
RUN pnpm --filter @rivaro/api exec prisma generate

# ---- Runtime -----------------------------------------------------------------
FROM base AS runtime
ENV NODE_ENV=production
# Run as the built-in unprivileged node user.
COPY --from=build --chown=node:node /app /app
USER node
WORKDIR /app/apps/api
EXPOSE 4000
# Liveness/readiness are served by the app at /healthz and /readyz.
CMD ["pnpm", "exec", "tsx", "src/server.ts"]

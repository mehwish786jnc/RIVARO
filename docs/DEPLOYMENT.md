# Deployment

Rivaro ships as two deployable units plus managed services:

| Component | What it is | Where it runs |
|-----------|-----------|----------------|
| **Web** | Static SPA (Vite build) | Any static host or the bundled nginx image |
| **API** | Node/Express service (run via `tsx`) | Any container host |
| **Database + Auth** | Supabase (Postgres + GoTrue) | Supabase (managed) |
| **AI** | `AIProvider` → Ollama (dev) / hosted inference (prod) | See "AI in production" |

The recommended, portable path is **Docker + docker-compose**. A managed-PaaS path
(Render/Cloudflare) is documented at the end as an alternative.

> **Live deployment (free, no credit card):** the hosted stack runs on
> **Render** (API web service + web static site) with **Groq** for AI and
> Supabase for DB/auth. Follow [DEPLOY_RENDER.md](DEPLOY_RENDER.md). A paid,
> self-hosted-Ollama alternative on **Fly.io** is in [DEPLOY_FLY.md](DEPLOY_FLY.md).
> The Docker and PaaS options below remain valid for other targets.

---

## Option A — Docker (recommended, portable)

Images:
- `apps/api/Dockerfile` — multi-stage; installs only the API + its workspace
  dependency, generates the Prisma client, runs as the unprivileged `node` user,
  and starts the server through `tsx` (the shared package is published as TS
  source — see [ARCHITECTURE.md](ARCHITECTURE.md#workspace--runtime)).
- `apps/web/Dockerfile` — builds the SPA and serves it with nginx (SPA fallback +
  cache headers in `apps/web/nginx.conf`).

Both build from the **repository root** as context.

### 1. Configure

```bash
cp apps/api/.env.example apps/api/.env   # fill DATABASE_URL, DIRECT_URL, SUPABASE_*
# Public (anon) web values — docker-compose reads these from the shell/root .env:
export VITE_SUPABASE_URL="https://<ref>.supabase.co"
export VITE_SUPABASE_ANON_KEY="<anon-public-key>"
export VITE_API_BASE_URL="http://localhost:4000"
```

> `VITE_*` values are **baked into the web bundle at build time** and are public
> by design (anon key only). **Never** pass a server secret as a build arg.

### 2. Apply database migrations (once per environment)

```bash
pnpm install
pnpm --filter @rivaro/api prisma:deploy   # prisma migrate deploy against DIRECT_URL
```

### 3. Run

```bash
docker compose up --build            # api on :4000, web on :8080
docker compose --profile ai up --build   # also start a local Ollama on :11434
```

Open http://localhost:8080. Health: `GET http://localhost:4000/readyz`.

### Building images individually

```bash
docker build -f apps/api/Dockerfile -t rivaro-api .
docker build -f apps/web/Dockerfile \
  --build-arg VITE_SUPABASE_URL=... \
  --build-arg VITE_SUPABASE_ANON_KEY=... \
  --build-arg VITE_API_BASE_URL=https://api.example.com \
  -t rivaro-web .
```

The API container reads its config from the environment (`--env-file apps/api/.env`
or your orchestrator's secret store). Set `NODE_ENV=production` and a correct
`WEB_ORIGIN` (the exact web origin, for CORS).

### Fully-local Postgres (no Supabase) — optional

Supabase also provides **auth**, which the API verifies and the web uses, so a
local Postgres only replaces the database, not auth. If you want a local DB for
development, add a `postgres` service to `docker-compose.yml` and point
`DATABASE_URL`/`DIRECT_URL` at it — but you still need a Supabase project (or
another GoTrue-compatible issuer) for login. For most deployments, keep Supabase.

---

## Database (Supabase)

1. Create the project; copy connection strings and API keys.
2. Set `DATABASE_URL` (pooled, port 6543, `?pgbouncer=true&connection_limit=1`) and
   `DIRECT_URL` (direct, port 5432).
3. Apply migrations — **always via migrations, never hand-edited**:
   ```bash
   pnpm --filter @rivaro/api prisma:deploy
   ```
4. **Authentication → URL Configuration**: add each web origin to the redirect
   allow-list (local `http://localhost:8080` / `:5173`, and your production domain).

---

## AI in production — the honest limitation

Local Ollama runs on the developer's machine and is **not reachable** by a deployed
API. Options:

1. **Hosted inference (recommended):** run Ollama/vLLM on a small GPU/CPU VM, or use
   a managed OpenAI-compatible endpoint. Implement a new `AIProvider` (e.g.
   `OpenAICompatProvider`) and select it with `AI_PROVIDER` — no business-logic
   change. The provider is memoised and swappable by design.
2. **Secured tunnel (dev/demo only):** expose local Ollama via an authenticated
   tunnel. Not for real users, and never expose an unauthenticated Ollama port.

Rivaro **never fabricates AI results**. If no provider is reachable, AI-dependent
actions return a clear, retryable error rather than fake content.

---

## Option B — Managed PaaS (alternative)

| Component | Host | Build / Start |
|-----------|------|---------------|
| Web | Cloudflare Pages / Netlify / Vercel (static) | build `pnpm --filter @rivaro/web build`, output `apps/web/dist`, SPA redirect via `apps/web/public/_redirects` |
| API | Render (Web Service) | build `corepack enable && pnpm install --frozen-lockfile && pnpm --filter @rivaro/api prisma:generate`; start `pnpm --filter @rivaro/api serve`; health `/readyz` |
| DB + Auth | Supabase | as above |

Set every variable from `apps/api/.env.example` on the API host (real values),
`WEB_ORIGIN` to the exact web origin, and `NODE_ENV=production`. On the web host
set `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_API_BASE_URL`.

> The API start command is `serve` (`tsx src/server.ts`), not `start`
> (`node dist/server.js`): the shared workspace package is TS source, so the
> server runs through the TypeScript runtime. `pnpm typecheck` still gates types.

---

## CORS & secrets checklist

- `WEB_ORIGIN` lists the exact web origin(s); credentials are only shared with those.
- Only `VITE_`-prefixed values reach the browser bundle. `SUPABASE_SERVICE_ROLE_KEY`
  and every other server secret stay server-side.
- `.env` files are git-ignored and excluded from Docker build context (`.dockerignore`).
- See [../SECURITY.md](../SECURITY.md) for the full security model.

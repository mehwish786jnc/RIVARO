# Deployment

| Component | Host | Notes |
|-----------|------|-------|
| Web (SPA) | Cloudflare Pages | Static build from `apps/web` |
| API       | Render (Web Service) | Node, from `apps/api` |
| Database + Auth | Supabase | Postgres + GoTrue auth |
| AI (dev)  | Local Ollama | **Not reachable in production** |

## Database (Supabase)

1. Create the project; copy connection strings and API keys.
2. Set `DATABASE_URL` (pooled, 6543) and `DIRECT_URL` (direct, 5432).
3. Apply migrations against the project:
   ```bash
   pnpm --filter @rivaro/api prisma:deploy   # prisma migrate deploy
   ```
   Always use migrations — never hand-edit the production database.

## API (Render)

- **Root directory:** repo root (monorepo).
- **Build command:** `corepack enable && pnpm install --frozen-lockfile && pnpm --filter @rivaro/api build`
- **Start command:** `pnpm --filter @rivaro/api start`
- **Health check path:** `/readyz`
- **Environment:** set every variable from `apps/api/.env.example` (real values).
  Set `WEB_ORIGIN` to your Cloudflare Pages domain. Set `NODE_ENV=production`.
- Free tier cold-starts (~50s after idle). `/readyz` + an uptime pinger mitigate this.

## Web (Cloudflare Pages)

- **Build command:** `corepack enable && pnpm install --frozen-lockfile && pnpm --filter @rivaro/web build`
- **Build output directory:** `apps/web/dist`
- **Environment:** `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_API_BASE_URL`
  (your Render API URL).
- Add an SPA redirect so client routes resolve: create `apps/web/public/_redirects` with
  `/*  /index.html  200` (added in the deployment phase).

## AI in production — the honest limitation

Local Ollama runs on the developer's machine and is **not accessible** to the deployed
API when that machine is off or behind a home NAT. Options:

1. **Hosted inference** (recommended): run Ollama/vLLM on a small GPU/CPU VM, or use a
   managed OpenAI-compatible endpoint. Implement a new `AIProvider` (e.g.
   `OpenAICompatProvider`) and switch via `AI_PROVIDER` — no business-logic change.
2. **Secured tunnel** (dev/demo only): expose local Ollama via an authenticated tunnel.
   Not for real users.

Rivaro never fabricates AI results. If no provider is reachable, AI-dependent actions
return a clear, retryable error.

## CORS & secrets

- `WEB_ORIGIN` must list the exact Cloudflare Pages origin(s).
- Never ship `SUPABASE_SERVICE_ROLE_KEY` or any server secret to the browser. Only
  `VITE_`-prefixed values reach the web bundle.

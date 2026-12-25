# Deploying Rivaro to Fly.io

This is the exact runbook for the live deployment. Three Fly apps in one org:

| App | What | Exposure |
|---|---|---|
| `rivaro-ollama` | Ollama inference (llama3 8B on CPU) | **private only** — no public IP |
| `rivaro-api` | Express API (`apps/api/Dockerfile`) | public `https://rivaro-api.fly.dev` |
| `rivaro-web` | React SPA via nginx (`apps/web/Dockerfile`) | public `https://rivaro-web.fly.dev` |

Database + auth stay on the existing **Supabase** project. The API reaches
Ollama over Fly's private network at `http://rivaro-ollama.flycast:11434`, which
is never exposed to the internet.

> Run every command **from the repo root**. The Dockerfiles use the repo root as
> their build context (pnpm workspace), and the `-c` flag selects each app's config.

---

## 0. One-time local setup

```bash
brew install flyctl          # or: curl -L https://fly.io/install.sh | sh
fly auth login               # opens a browser
# Add a payment method in the Fly dashboard — the Ollama VM and volume bill to it.
```

## 1. Create the apps + the model volume

```bash
fly apps create rivaro-ollama
fly apps create rivaro-api
fly apps create rivaro-web

# Persistent storage for the model weights (survives restarts/auto-stop).
fly volumes create ollama_models --size 20 --region lhr -a rivaro-ollama --yes
```

## 2. Deploy Ollama (private) and pull the model

```bash
fly deploy -c fly/ollama/fly.toml

# Pull llama3 into the volume once. The machine is running right after deploy.
fly ssh console -a rivaro-ollama -C "ollama pull llama3"

# Confirm it has NO public IP (list should be empty of public v4/v6):
fly ips list -a rivaro-ollama
```

If `fly ips list` shows a public address, remove it — Ollama must stay private:
`fly ips release <addr> -a rivaro-ollama`.

## 3. Configure + deploy the API

Set secrets (reads DB + Supabase values from `apps/api/.env` without printing
them, then adds the production overrides):

```bash
{
  grep -E '^(DATABASE_URL|DIRECT_URL|SUPABASE_URL|SUPABASE_ANON_KEY|SUPABASE_SERVICE_ROLE_KEY)=' apps/api/.env
  echo "NODE_ENV=production"
  echo "WEB_ORIGIN=https://rivaro-web.fly.dev"
  echo "OLLAMA_BASE_URL=http://rivaro-ollama.flycast:11434"
  echo "OLLAMA_MODEL=llama3"
  echo "AI_TIMEOUT_MS=120000"
  echo "AI_MAX_RETRIES=1"
} | fly secrets import -a rivaro-api

fly deploy -c apps/api/fly.toml
```

## 4. Deploy the web app

The public client values are baked in at build time via `apps/web/fly.toml`
(`[build.args]`). Just deploy:

```bash
fly deploy -c apps/web/fly.toml
```

## 5. Point Supabase auth at the live site

In the **Supabase dashboard → Authentication → URL Configuration**:

- **Site URL:** `https://rivaro-web.fly.dev`
- **Redirect URLs:** add `https://rivaro-web.fly.dev/auth/callback`

Without this, Google sign-in and email confirmations redirect to the wrong place.

## 6. Database migrations

The app reuses the existing Supabase DB, whose migrations are already applied.
Re-running is idempotent and safe:

```bash
pnpm --filter @rivaro/api exec prisma migrate deploy   # uses DATABASE_URL from apps/api/.env
```

---

## Verify end-to-end

```bash
curl https://rivaro-api.fly.dev/healthz        # => {"status":"ok",...}
fly logs -a rivaro-ollama                       # model load lines on first generate
```

Then in a browser at `https://rivaro-web.fly.dev`: sign up / log in → upload a JD
→ approve → build roadmap → generate an assessment. The **first** generation is
slow (Ollama machine cold-starts and loads the model; the API's one retry absorbs
it); subsequent ones are faster while the machine stays warm (`OLLAMA_KEEP_ALIVE=30m`).

## Cost levers (all in `fly/ollama/fly.toml`)

- **Idle cost is near-zero**: the Ollama machine auto-stops when no one is
  generating (`min_machines_running = 0`) and auto-starts on the next request.
- The 20 GB volume bills continuously (~$3/mo).
- **Faster**: switch the `[[vm]]` to a GPU machine (needs Fly GPU access).
- **Always warm** (no cold-start wait, higher cost): set `min_machines_running = 1`.

## Updating after code changes

```bash
git push                                   # keep the repo current
fly deploy -c apps/api/fly.toml            # redeploy API
fly deploy -c apps/web/fly.toml            # redeploy web (rebuilds the bundle)
```

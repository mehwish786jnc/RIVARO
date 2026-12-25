# Deploying Rivaro free on Render (no credit card)

The live, card-free stack:

| Piece | Where | Cost |
|---|---|---|
| Web (SPA) | Render **static site** | Free |
| API (Express) | Render **web service** (Docker, free plan) | Free (sleeps after ~15 min idle) |
| AI | **Groq** hosted API (OpenAI-compatible) | Free tier (rate/token limits) |
| DB + Auth | Supabase (existing) | Free (pauses after 7 days idle) |

No payment method required on any of these. Everything is driven by
[`render.yaml`](../render.yaml) (a Render Blueprint).

---

## 1. Get a free Groq API key (no card)

1. Sign up at https://console.groq.com .
2. API Keys → Create API Key → copy it (starts with `gsk_...`).

This key is a **server secret** — it goes only into Render's dashboard, never the
repo or the browser.

## 2. Make sure the code is on GitHub

Render deploys from the repo. Push the branch (or merge to `main` first — Render
can deploy any branch):

```bash
git push
```

## 3. Create the Render Blueprint

1. Sign up at https://render.com (GitHub login; no card for free services).
2. Dashboard → **New → Blueprint** → connect this repo → pick the branch.
3. Render reads `render.yaml` and proposes two services: `rivaro-api`, `rivaro-web`.

## 4. Set the API secrets

In the `rivaro-api` service, set the env vars marked `sync: false`. Copy the DB +
Supabase values from your local `apps/api/.env`:

| Key | Value |
|---|---|
| `DATABASE_URL` | from `apps/api/.env` |
| `DIRECT_URL` | from `apps/api/.env` |
| `SUPABASE_URL` | from `apps/api/.env` |
| `SUPABASE_ANON_KEY` | from `apps/api/.env` |
| `SUPABASE_SERVICE_ROLE_KEY` | from `apps/api/.env` |
| `GROQ_API_KEY` | the `gsk_...` key from step 1 |

Then **Apply** — Render builds and deploys both services.

## 5. Fix URLs if the names were taken

`render.yaml` assumes `https://rivaro-api.onrender.com` and
`https://rivaro-web.onrender.com`. If those subdomains were taken, Render assigns
suffixed URLs. If so, update:

- `rivaro-api` env `WEB_ORIGIN` → the real web URL
- `rivaro-web` env `VITE_API_BASE_URL` → the real API URL

…then redeploy both (the web must rebuild to bake in the new API URL).

## 6. Point Supabase auth at the live site

Supabase dashboard → **Authentication → URL Configuration**:

- **Site URL:** your web URL (e.g. `https://rivaro-web.onrender.com`)
- **Redirect URLs:** add `<web URL>/auth/callback`

## 7. Database migrations

The app reuses the existing Supabase DB (migrations already applied). Re-running
is idempotent:

```bash
pnpm --filter @rivaro/api exec prisma migrate deploy
```

---

## Verify end-to-end

```bash
curl https://rivaro-api.onrender.com/healthz    # => {"status":"ok",...}
```

Then at the web URL: sign up / log in → upload a JD → approve → build roadmap →
generate an assessment. With Groq, generation takes **seconds** (not the ~80s
Ollama took locally). The only slow moment is the API's first request after it
has slept (~30–60s cold start), then it's fast until it idles again.

## Switching AI back to local Ollama

Nothing here changes local dev: `apps/api/.env` still has `AI_PROVIDER=ollama`.
Only Render runs with `AI_PROVIDER=groq`. The selector is
[`apps/api/src/lib/ai/index.ts`](../apps/api/src/lib/ai/index.ts).

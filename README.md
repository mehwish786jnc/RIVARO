<div align="center">
  <img src="apps/web/public/logo.png" alt="Rivaro" width="200" />
  <h1>Rivaro</h1>
  <p><strong>Don't just prepare. Prove you're ready.</strong></p>
  <p>AI-powered interview preparation — JD analysis, personalized roadmaps, adaptive assessments, persistent progress.</p>
</div>

---

## What Rivaro is

Rivaro is a personalized interview-preparation coach. It ingests a job description,
uses AI to extract a weighted skill map, generates a day-by-day study roadmap bounded
by your interview date and available hours, teaches each topic, and makes you **prove**
mastery via graded assessments (≥85% to unlock the next level). All progress is stored
in PostgreSQL, so it survives refreshes, logouts, and new devices.

## Monorepo layout

```
rivaro/
├── apps/
│   ├── api/            Express + TypeScript REST API, Prisma, Supabase Auth verification
│   │   ├── prisma/     schema.prisma (16 models) + migrations
│   │   └── src/        config, lib, middleware, modules/*, ai/* (later phases)
│   └── web/            React + Vite + TS SPA (Tailwind, React Query, RHF, Zod, Recharts)
│       └── src/        features/*, components/*, pages/*, routes/*, lib/*
└── packages/
    └── shared/         Zod schemas + enums shared by api and web
```

## Tech stack

| Layer     | Choice |
|-----------|--------|
| Frontend  | React 18, TypeScript, Vite, Tailwind CSS, React Router, TanStack Query, Zustand, React Hook Form, Zod, Recharts |
| Backend   | Node, Express, TypeScript, Prisma, Zod |
| Database  | Supabase PostgreSQL |
| Auth      | Supabase Auth (browser) + API-side JWT verification |
| AI        | Ollama (local dev) behind a swappable `AIProvider` interface |
| Hosting   | Docker (portable) — or Web → Cloudflare Pages · API → Render · DB → Supabase |

## Authentication model

The browser signs up / logs in / resets password via **Supabase Auth** (anon key) —
Supabase owns password hashing, email verification, and recovery. The browser sends the
resulting access token as `Authorization: Bearer <token>`. The API verifies the token on
every request and **lazily provisions** a local `UserProfile` keyed by the Supabase user id.
Every query is scoped by `ownerId`, enforced server-side.

> `GET/PUT /api/auth/me` are the only auth endpoints; register/login/logout happen in the
> browser against Supabase rather than being re-implemented (and weakened) server-side.

## Prerequisites

- Node ≥ 20 and `pnpm` (`npm i -g pnpm`)
- A [Supabase](https://supabase.com) project (free tier) — for Postgres + Auth
- [Ollama](https://ollama.com) running locally for AI (dev only): `ollama pull llama3`

## Quick start

```bash
# 1. Install
pnpm install

# 2. Configure environment
cp apps/api/.env.example apps/api/.env   # fill in DATABASE_URL, SUPABASE_*, etc.
cp apps/web/.env.example apps/web/.env   # fill in VITE_SUPABASE_*

# 3. Create the database schema (requires DATABASE_URL + DIRECT_URL)
pnpm --filter @rivaro/api prisma:generate
pnpm --filter @rivaro/api prisma:migrate   # runs prisma migrate dev

# 4. Run both apps
pnpm dev            # api on :4000, web on :5173
```

Open http://localhost:5173.

## Run with Docker (portable)

```bash
cp apps/api/.env.example apps/api/.env        # fill DATABASE_URL, DIRECT_URL, SUPABASE_*
export VITE_SUPABASE_URL=... VITE_SUPABASE_ANON_KEY=... VITE_API_BASE_URL=http://localhost:4000
pnpm --filter @rivaro/api prisma:deploy       # apply migrations once
docker compose up --build                     # api :4000, web :8080
docker compose --profile ai up --build        # also start a local Ollama
```

Full details, including a managed-PaaS (Cloudflare/Render) alternative, are in
[`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md).

## Supabase setup (one-time)

1. Create a project at supabase.com.
2. **Project Settings → API**: copy the Project URL and `anon` public key into both
   `.env` files, and the `service_role` key into `apps/api/.env` (server-only, optional).
3. **Project Settings → Database → Connection string**: copy the pooled URL (port 6543)
   into `DATABASE_URL` and the direct URL (port 5432) into `DIRECT_URL`.
4. **Authentication → URL Configuration**: add `http://localhost:5173` to redirect URLs
   (and later your Cloudflare Pages domain). For local dev you can disable email
   confirmation under **Authentication → Providers → Email** to test faster.

## Scripts

| Command | What it does |
|---------|--------------|
| `pnpm dev` | Run API + web together |
| `pnpm typecheck` | TypeScript across all packages |
| `pnpm lint` | ESLint across all packages |
| `pnpm test` | Vitest across all packages |
| `pnpm build` | Production build of every package |
| `pnpm prisma:migrate` | Create/apply a dev migration |
| `pnpm prisma:studio` | Open Prisma Studio |

## Health checks

- `GET /healthz` — liveness (process up)
- `GET /readyz` — readiness (DB + AI reachability)

## Documentation

- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — system shape, modules, data model, AI provider
- [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) — Docker + managed-PaaS deployment
- [`docs/TESTING.md`](docs/TESTING.md) — unit/E2E strategy + manual QA checklist
- [`docs/PHASES.md`](docs/PHASES.md) — phased delivery plan (all phases ✅)
- [`SECURITY.md`](SECURITY.md) — threat model, invariants, hardening checklist

## AI / Ollama

AI inference runs through a swappable `AIProvider`. In development it points at your local
Ollama (`OLLAMA_BASE_URL`, `OLLAMA_MODEL`). **Local Ollama is not reachable from the
deployed API** (Render cannot call your Mac). For production you must point `AI_PROVIDER`
at a hosted inference endpoint — see [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md). Rivaro
never silently substitutes fake AI output; if inference is unavailable the user gets a
clear, retryable error.

## Status

Built in phases (see [`docs/PHASES.md`](docs/PHASES.md)) — **all phases complete**.

- **Phase 1 ✅** — monorepo, Prisma schema, env validation, Supabase-Auth JWT
  verification, auth UI, protected routes, profile, health checks, tests.
- **Phase 2 ✅** — JD upload (PDF/DOCX/paste), AI analysis → weighted skill map, edit + approve.
- **Phase 3 ✅** — AI topic breakdown, deterministic roadmap scheduler, lazy learning content, progress.
- **Phase 4 ✅** — MCQ generation + validation, server-authoritative scoring (85% + core-concept safeguard), autosave/resume, results.
- **Phase 5 ✅** — server-sourced dashboard + analytics (Recharts), readiness, per-skill progress, score trends.
- **Phase 6 ✅** — Playwright persistence E2E, clean security review, Docker deployment, full docs.

## License

Private / unpublished.

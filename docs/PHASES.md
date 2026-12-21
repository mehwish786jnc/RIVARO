# Rivaro — Phased delivery plan

Each phase ends with: typecheck + lint + tests green, a summary of changes, what works,
what's incomplete, and an approval gate before the next phase.

## Phase 1 — Foundation ✅
- pnpm monorepo (`apps/api`, `apps/web`, `packages/shared`).
- Prisma schema: all 16 models + enums, FKs, indexes, cascade rules.
- Env validation (Zod) for API and web; `.env.example` for both.
- Supabase-Auth JWT verification middleware + lazy `UserProfile` provisioning.
- Web auth: sign up, sign in, sign out, password recovery, protected routes, session
  persistence, profile edit.
- API: `/api/auth/me` (GET/PUT), `/healthz`, `/readyz`, error envelope, rate limiting,
  helmet, CORS, structured logging.
- Tests: API (health, auth guard, 404), web (landing renders).

## Phase 2 — JD upload + AI analysis
- JD upload (PDF/DOCX/paste) with type + size validation.
- PDF (`pdf-parse`) and DOCX (`mammoth`) extraction.
- `AIProvider` interface + `OllamaProvider`; prompt templates; Zod-validated structured
  JSON output; retry/timeout/model-availability checks.
- JD analysis → weighted skills (sum 100), explicit vs inferred, categories; preview +
  edit/approve before roadmap.

## Phase 3 — Roadmap + learning
- Roadmap generation across available days; editable; regenerate on date change without
  losing completed progress; missed-day re-plan.
- Topics/subtopics, learning content generation, topic status persistence.

## Phase 4 — Assessment engine
- MCQ generation (easy/medium/hard, 10–15), de-duplication, validation (exactly one
  correct answer, valid explanations), question rotation.
- Server-authoritative scoring, 85% pass, level unlocking, core-concept safeguard,
  targeted revision, atomic submission, resume interrupted attempts.
- Correct answers never exposed pre-submission.

## Phase 5 — Dashboard + analytics
- Overall + skill-wise progress, roadmap view, assessment history, AI recommendations,
  charts (Recharts). Always server-sourced.

## Phase 6 — Tests, security, deploy, docs
- Full persistence E2E test (register → upload → roadmap → topic → assessment → refresh →
  logout/login → progress intact).
- Security review, performance, deployment configs, complete docs.

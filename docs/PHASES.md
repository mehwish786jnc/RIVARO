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

## Phase 2 — JD upload + AI analysis ✅
- JD upload (PDF/DOCX/paste) with type + size validation (multer, 5MB default).
- PDF (`pdf-parse`) and DOCX (`mammoth`) extraction; scanned/empty files rejected.
- `AIProvider` interface + `OllamaProvider` (memoised factory); `format:json`,
  per-request timeout + retries with corrective re-prompt; model-availability check.
- JD analysis → Zod-validated structured JSON; skill weights normalised server-side
  to sum to 100; prompt-injection defence (JD framed as untrusted data).
- Preview + edit (summary, skills, weights, priority, add/remove) + approve before
  roadmap. Correct answers n/a here; approval gates Phase 3.
- REST: `GET/POST /api/jd`, `GET/DELETE /api/jd/:id`, `POST /api/jd/:id/analyze`,
  `PUT /api/jd/:id/analysis`, `POST /api/jd/:id/analysis/approve` (all owner-scoped).
- Web: job-descriptions list, upload (file/paste tabs), detail with animated weighted
  skill map, edit + approve. Tests: route guards, weight normalization, lenient AI schema.

## Phase 3 — Roadmap + learning ✅
- Topic breakdown: approved skill map → AI-generated Topics + Subtopics (one call,
  weighted by skill priority); unmatched topics attach to the top skill so nothing
  is dropped; AI failure throws (never fabricated).
- Roadmap generation: deterministic scheduler distributes topics across the days
  to the interview, balanced by count + estimated minutes, ordered by priority, with
  an over-capacity flag when content exceeds the daily-hours budget. The final days
  before the interview are reserved as **buffer days** (review / rest / catch-up) —
  up to 3, capped at half the plan so study days are never outnumbered.
- Editable + resilient: change dates/hours to reschedule, and "re-plan from today"
  redistributes remaining work — both rebuild the day layout while preserving Topics
  and all `TopicProgress` (completed topics are excluded from the new schedule, never
  lost). Regenerating topics is explicit/opt-in.
- Learning content generated lazily per topic (overview, explanation, worked example,
  interview scenario, key points); first generation marks the topic IN_PROGRESS.
- Topic status persisted per user (NOT_STARTED / IN_PROGRESS / COMPLETED /
  NEEDS_REVISION). Skill/topic/role text treated as untrusted data in all prompts.
- REST: `GET/POST/PUT /api/jd/:id/plan`, `POST /api/jd/:id/plan/replan`,
  `GET /api/topics/:id`, `POST /api/topics/:id/learn`, `PUT /api/topics/:id/progress`
  (all owner-scoped). Web: roadmap hub, per-JD day-by-day timeline with progress ring,
  edit/replan/regenerate, topic learning page with progress tracking.
- Tests: scheduler (distribution, ordering, capacity, completed-excluded, horizon),
  route guards, lenient AI topic/learning schemas.

## Phase 4 — Assessment engine ✅
- MCQ generation: approved topic → AI-generated multiple-choice questions across
  difficulty levels (easy/medium/hard, 8–20). Every question is validated and
  de-duplicated server-side — exactly one correct option, non-empty explanation,
  2–4 options — and anything that fails is dropped; if too few survive we throw
  rather than ship a broken quiz (never fabricated). Option order is shuffled so
  the correct answer isn't positionally predictable.
- Server-authoritative scoring: a single submit path writes the answers, grades
  them against the server-held correct option, and computes the score. Pass needs
  BOTH ≥ 85% AND the core-concept safeguard — HARD questions are treated as
  non-negotiable fundamentals (≥ 67% of them correct), so a high score padded
  with easy questions can't mask missing basics. Scoring is a pure, unit-tested
  module; the client never computes a score.
- Correct answers are NEVER exposed before submission: the in-progress question/
  attempt views omit `isCorrect`, option rationales and the explanation. Full
  results (correct answers, explanations, per-question outcomes) are a separate
  view returned only for a submitted attempt.
- Atomic submission + resume: answers autosave to the server (resume an
  interrupted attempt where you left off), and submission is one transaction
  (answers graded, score/pass saved, targeted revision recommendations created
  for every missed question, topic status updated). Passing marks the topic
  COMPLETED — the proof that unlocks it; failing marks it NEEDS_REVISION.
- Question rotation: regenerating replaces the questions with a fresh set
  (opt-in; clears prior attempts). Topic/skill/role text is treated as untrusted
  data in all prompts.
- REST: `GET/POST /api/topics/:id/assessment`, `POST .../assessment/attempts`,
  `GET /api/attempts/:id`, `PUT /api/attempts/:id/answers`,
  `POST /api/attempts/:id/submit`, `GET /api/assessments` (all owner-scoped).
  Web: assessments hub, per-topic quiz runner (question palette, mark-for-review,
  autosave) and a full results review; "Test yourself" entry from each topic.
- Tests: question validation (one-correct / dedup / option-cap / missing
  explanation), server-authoritative scoring + core-concept safeguard, route
  guards, lenient AI question schema.

## Phase 5 — Dashboard + analytics ✅
- Server-sourced aggregation endpoint `GET /api/dashboard` (owner-scoped): a pure,
  unit-tested aggregator (`dashboard.aggregate.ts`) turns the user's own rows into
  overall + per-skill progress, roadmap countdowns, assessment stats + history, and
  open revision recommendations. The web client computes **no** metric itself.
- Readiness metric: anchored on topic completion (a topic only reaches COMPLETED by
  passing its assessment) and nudged by assessment average, so started-but-unproven
  work doesn't read as "ready".
- Dashboard UI rebuilt with real analytics and Recharts: readiness ring, topic-status
  breakdown (segmented bar, reserved status colours + labelled legend), per-skill
  completion (weakest first), assessment-score trend (with the 85% pass marker),
  roadmap cards with days-to-interview, and targeted revision recommendations. Charts
  follow the data-viz palette rules (single brand hue for series; status colours
  always carry a text label). Users with no data see a get-started track, never fake
  charts.
- Performance: the dashboard (and Recharts) is lazy-loaded into its own chunk, so the
  public landing bundle is unchanged.
- Tests: route guard (401) + aggregation maths (status counts, completion %, readiness
  blend, per-skill grouping + sort, history ordering, days-remaining, recommendation
  topic resolution).

## Phase 6 — Tests, security, deploy, docs ✅
- **Full persistence E2E** (`e2e/`, Playwright): a deterministic auth-persistence spec
  (register → hard reload → logout/clear-cookies → relogin, all state intact) plus an
  AI-gated full-flow spec (register → upload → analyze → approve → roadmap → learn →
  assess → relogin keeps everything). Self-skips without a live stack, so it never
  breaks the hermetic `pnpm test` gate. Mirrored by a manual QA checklist in
  `docs/TESTING.md`.
- **Security review** (run via the security-review workflow): **no high-confidence
  exploitable findings.** Verified owner-scoping/IDOR on every endpoint, auth (remote
  JWT validation, no trusted client ids), no pre-submission answer leakage,
  server-only scoring, no interpolated raw SQL / path / XXE, correct secret handling,
  and the new infra. See [`../SECURITY.md`](../SECURITY.md).
- **Deployment (Docker, portable):** multi-stage API image (runs as non-root via
  `tsx`), nginx-served web image (SPA fallback + cache headers), root
  `docker-compose.yml` with an optional local-Ollama profile, `.dockerignore`, and
  SPA `_redirects`. API start is `serve` (TS runtime) because the shared package is TS
  source. A managed-PaaS alternative is kept in `docs/DEPLOYMENT.md`.
- **Docs:** `docs/ARCHITECTURE.md` (system shape, request lifecycle, modules, data
  model, AI provider, security-critical patterns), `docs/TESTING.md`,
  `SECURITY.md` (threat model + hardening checklist), expanded `docs/DEPLOYMENT.md`,
  and an updated `README.md`.

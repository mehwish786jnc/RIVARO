# Architecture

Rivaro turns a job description into proof of interview readiness: analyze a JD into
a weighted skill map, generate a day-by-day roadmap, teach each topic, and make the
user **pass an assessment** to mark a topic complete. Everything the user does is
persisted and owner-scoped.

## System shape

```
┌──────────────┐     Bearer JWT      ┌───────────────┐    Prisma    ┌──────────────┐
│   Web (SPA)  │ ───────────────────▶│   API (Node)  │ ────────────▶│  Supabase    │
│ React + Vite │  JSON over HTTPS     │ Express + TS  │              │  Postgres    │
└──────┬───────┘                      └──────┬────────┘              └──────────────┘
       │  signup/login/reset (anon key)      │  generateJSON()
       ▼                                      ▼
┌──────────────┐                      ┌───────────────┐
│ Supabase Auth│                      │  AIProvider   │ ──▶ Ollama (dev) / hosted (prod)
│   (GoTrue)   │                      │  (swappable)  │
└──────────────┘                      └───────────────┘
```

- **Web** handles sign-up / sign-in / recovery directly against **Supabase Auth**
  with the public anon key, then calls the API with `Authorization: Bearer <token>`.
- **API** verifies every token, lazily provisions a local `UserProfile`, and scopes
  every query by `ownerId`. All business logic (scoring, scheduling, validation)
  lives here — the client never decides a score or a pass/fail.
- **AI** is reached only from the API through a swappable `AIProvider`.

## Workspace & runtime

pnpm workspace with three packages:

```
apps/api        Express REST API (TypeScript, ESM/NodeNext)
apps/web        React 18 + Vite SPA
packages/shared Zod schemas + enums + response-view types, imported by both
```

`@rivaro/shared` is published as **TypeScript source** (`exports → ./src/index.ts`),
not a compiled artifact. Consequences:

- The web build resolves it via a Vite alias to the source — no build step.
- `pnpm typecheck` across both apps validates shared types directly.
- The API runs through **`tsx`** (`pnpm --filter @rivaro/api serve`) so the shared
  `.ts` resolves at runtime. `tsc` still runs in `typecheck` as the type gate; the
  compiled `start` path exists but `serve` is the supported runtime (see
  [DEPLOYMENT.md](DEPLOYMENT.md)).

Import specifiers use NodeNext `.js` suffixes throughout the API.

## Request lifecycle (API)

```
helmet → CORS (WEB_ORIGIN allow-list) → rate limit → JSON/multipart body parse
      → requireAuth (verify Supabase JWT, attach UserProfile)
      → validate({ body|query|params }) with a Zod schema (parses & REPLACES req fields)
      → asyncHandler(route) → service (Prisma, owner-scoped) → JSON envelope
      → centralized error handler (ApiError → { error: { code, message } })
```

- **`requireAuth`** verifies the token with Supabase and resolves/creates the local
  `UserProfile`; `getUser(req)` returns it, and `user.id` is the `ownerId` used by
  every service query.
- **`validate`** replaces `req.body/query/params` with the parsed, typed result, so
  handlers never see unvalidated input.
- **`ApiError`** static factories (`badRequest`, `unauthorized`, `forbidden`,
  `notFound`, `conflict`, `tooMany`, `upstream`, `internal`) map to a single JSON
  error envelope.

## Modules (`apps/api/src/modules/*`)

| Module | Responsibility |
|--------|----------------|
| `auth` | `GET/PUT /api/auth/me` (profile). Register/login happen in the browser against Supabase. |
| `jd` | Upload (PDF/DOCX/paste), extraction, AI analysis → weighted skill map, edit + approve. |
| `prep` | Topic breakdown from the approved skill map, deterministic roadmap scheduler, lazy per-topic learning content, topic progress. |
| `assessment` | MCQ generation + server-side validation/dedup, **server-authoritative scoring**, attempts (autosave/resume), results, revision recommendations. |
| `dashboard` | Read-only aggregation of progress + analytics across all of the above. |

Each module follows the same layering: `*.routes.ts` (thin, guarded) → `*.service.ts`
(Prisma + orchestration) → pure helpers (`*.scoring.ts`, `*.validate.ts`,
`*.aggregate.ts`, `*.serialize.ts`) that are unit-tested in isolation.

### Two security-critical patterns

- **Scoring is server-only.** `assessment.scoring.ts` is a pure module; the submit
  endpoint is the single path that grades answers against the server-held correct
  option and computes pass/fail (≥ 85% **and** the core-concept safeguard: ≥ 67% of
  HARD questions). The client never receives the information needed to self-score.
- **Correct answers are never exposed pre-submission.** `assessment.serialize.ts`
  has distinct views: the in-progress attempt view omits `isCorrect`, option
  rationales, and explanations; the full result view (with correct answers) is
  returned only for a `SUBMITTED` attempt.

## Data model

Prisma schema (`apps/api/prisma/schema.prisma`), 16 models keyed off `UserProfile`:

```
UserProfile
 └─ JobDescription ─ JDAnalysis ─ Skill ─ Topic ─ Subtopic
                                          ├─ LearningResource
                                          ├─ TopicProgress            (per user, per topic)
                                          └─ Assessment ─ Question ─ AnswerOption
 └─ PreparationPlan ─ PreparationDay ─ DayTopic
 └─ AssessmentAttempt ─ UserAnswer
 └─ RevisionRecommendation
```

Ownership is enforced two ways: rows the user owns directly carry `ownerId`
(`JobDescription`, `PreparationPlan`, `AssessmentAttempt`, `TopicProgress`,
`RevisionRecommendation`, `Assessment`); rows further down the tree (`Topic`,
`Question`, …) are scoped through their parent chain in every query, e.g.
`topic.skill.analysis.jobDescription.ownerId`. Schema changes go through
`prisma migrate`; the DB is never hand-edited.

## AI provider

`AIProvider` is an interface with one method, `generateJSON<T>({ system, prompt,
schema, temperature })`, returning `{ data, raw, model }`. `OllamaProvider` posts to
`/api/generate` with `format: 'json'`, an `AbortController` timeout (`AI_TIMEOUT_MS`),
and retries with a corrective re-prompt on parse/schema failure. The schema is a
Zod `ZodType<T>` so the output type is validated before anything is trusted or
persisted. Prompts frame user/JD/topic text as **untrusted data** (tagged), and the
system never substitutes fabricated output for a failed model call.

## Frontend

- React 18 + Vite + Tailwind; TanStack Query for server state (per-feature hooks in
  `features/*/use*.ts`), React Hook Form + Zod for forms, Framer Motion for motion.
- A thin axios client (`lib/api.ts`) attaches the bearer token and normalizes errors
  to `{ code, message }`.
- **Code-splitting:** the dashboard (which pulls in Recharts) is lazy-loaded via
  `React.lazy`, so charting code ships in its own chunk and never loads on the
  public landing page.
- The dashboard renders **only** server-computed metrics from `GET /api/dashboard`
  — it never derives a number client-side.

## Persistence guarantee

Because all state lives in Postgres and is keyed by the Supabase user id, progress
survives refreshes, logouts, and new devices. This is verified end-to-end by the
Playwright suite in `e2e/` (see [TESTING.md](TESTING.md)).

## Security

See [../SECURITY.md](../SECURITY.md) for the threat model, the owner-scoping
invariant, secret handling, and the deployment hardening checklist.

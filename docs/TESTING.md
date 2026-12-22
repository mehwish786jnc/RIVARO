# Testing

Two layers:

1. **Unit / integration (`pnpm test`)** — fast, hermetic, no external services. Runs
   in CI and locally. Covers pure logic (scoring, scheduling, validation,
   aggregation), route guards, and lenient AI-output schemas.
2. **End-to-end (`e2e/`, Playwright)** — against a live stack. Proves the
   persistence guarantee. Not part of `pnpm test`; run on demand.

## Unit / integration

```bash
pnpm test           # all packages
pnpm --filter @rivaro/api test
pnpm --filter @rivaro/web test
```

What's covered on the API (Vitest + supertest):

| Area | Examples |
|------|----------|
| Route guards | every protected endpoint returns 401 without a token |
| JD analysis | skill-weight normalization, lenient AI schema coercion |
| Roadmap scheduler | distribution, ordering by priority, over-capacity flag, completed-topics excluded, horizon |
| Assessment validation | exactly-one-correct, dedup, option cap, drop-missing-explanation |
| **Scoring** | percentage math, unanswered = wrong, **core-concept safeguard** (a high score missing HARD questions still fails) |
| **Dashboard aggregation** | status counts, completion %, readiness blend, per-skill grouping, history ordering, days-remaining |

Web (Vitest + Testing Library): the landing page renders. The scoring, validation,
and aggregation logic that matters is tested on the API where it actually runs.

## End-to-end (persistence)

The `e2e/` Playwright suite proves that progress is saved and survives refreshes,
logouts, and new devices. It runs against a running app and self-skips when
`E2E_BASE_URL` is absent.

```bash
cd e2e
pnpm install
pnpm install:browsers

# Deterministic persistence (web + API + Supabase; no AI):
E2E_BASE_URL=http://localhost:5173 pnpm test

# Full AI-dependent flow (needs Ollama + the model pulled):
E2E_BASE_URL=http://localhost:5173 E2E_RUN_AI=1 pnpm test
```

Use a **disposable** Supabase project with email confirmation disabled (the tests
create real throwaway users). See [`../e2e/README.md`](../e2e/README.md).

Covered:
- **auth persistence** (deterministic): register → hard reload stays signed in;
  logout → clear cookies (new device) → login lands back on the dashboard.
- **full preparation flow** (AI-gated): register → upload JD → analyze → approve →
  roadmap → topic → generate/take/submit assessment → relogin → everything persists.

## Manual QA checklist (full persistence flow)

Run against a live stack with Ollama up. This is the human version of the E2E flow —
use it for release sign-off.

1. **Register** a new account → lands on the dashboard (get-started track, no fake data).
2. **Upload a JD** (PDF, DOCX, and paste — try each). Oversized / scanned-image / empty
   files are rejected with a clear message.
3. **Analyze** the JD → a weighted skill map appears; weights sum to 100. Edit a
   weight / priority, add and remove a skill, then **approve**.
4. **Build the roadmap** with a start date, interview date, and hours/day → a
   day-by-day timeline appears, ordered by priority, with an over-capacity warning if
   the content exceeds the budget. Change the dates → it reschedules and keeps progress.
   "Re-plan from today" redistributes remaining topics.
5. **Open a topic** → generate learning content (overview, explanation, example,
   scenario, key points); the topic flips to **In progress**.
6. **Assessment**: from the topic, generate the assessment → start an attempt. Confirm
   the question payload does **not** contain correct answers (DevTools → Network).
   Answer some, mark one for review, navigate away and back → answers were autosaved.
   Submit → a score and pass/fail appear, with a core-concept status and targeted
   revision items for missed questions. Passing marks the topic **Completed**; failing
   marks it **Needs revision**.
7. **Dashboard** now shows real analytics: readiness ring, topic-status breakdown,
   per-skill completion, the assessment-score trend, roadmap countdowns, and
   recommendations — all server-sourced.
8. **Refresh** the page → still signed in; all state intact.
9. **Log out**, then **log back in** (ideally in a different browser/incognito) → the
   JD, roadmap, topic progress, and assessment history are all still there.

Pass criteria: nothing from steps 2–7 is lost after steps 8–9, and at no point does a
correct answer appear in a pre-submission API response.

## Gate before shipping

```bash
pnpm typecheck && pnpm lint && pnpm test && pnpm build
```

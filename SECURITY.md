# Security

Rivaro handles users' career data and AI-generated assessments. This document is the
threat model, the invariants the code must uphold, and the deployment checklist.

## Trust model

- **The browser is untrusted.** All authorization, scoring, and validation happen on
  the API. Client-side checks are UX only.
- **Supabase owns identity.** Sign-up, login, password hashing, email verification,
  and recovery happen in the browser against Supabase Auth (anon key). The API never
  re-implements (and so never weakens) password handling.
- **Uploaded documents are untrusted data.** JD text (and any instructions embedded
  in it) is framed as data in AI prompts, never followed as instructions.
- **The AI model is untrusted output.** Every model response is validated against a
  Zod schema before it is persisted or shown. Failed generations surface a retryable
  error — output is never fabricated or silently replaced.

## Authentication & authorization

- Every protected route is behind `requireAuth`, which verifies the Supabase JWT and
  resolves a local `UserProfile`. `getUser(req).id` is the `ownerId`.
- **Owner-scoping invariant:** every query that reads or writes user data is scoped to
  the authenticated user — directly via `ownerId`, or through the parent chain
  (`topic.skill.analysis.jobDescription.ownerId`) for nested rows. A missing/foreign
  id yields `404`, never another user's data. This is the single most important
  invariant; any new endpoint must preserve it.
- Route inputs are parsed and replaced by Zod schemas (`validate(...)`) before a
  handler runs.

## Assessment integrity

- **Server-authoritative scoring.** Grading and pass/fail (≥ 85% **and** ≥ 67% of HARD
  questions correct) are computed only in the submit path, against the server-held
  correct option. The client cannot self-score.
- **No answer leakage pre-submission.** In-progress attempt/question views omit
  `isCorrect`, option rationales, and explanations. Correct answers are returned only
  for an already-`SUBMITTED` attempt.

## Secrets

- Only `VITE_`-prefixed values reach the browser bundle (Supabase URL + anon key,
  API base URL). The **service-role key and all server secrets stay server-side**.
- `.env` files are git-ignored and excluded from the Docker build context
  (`.dockerignore`). No secret is baked into an image; the API reads config from the
  environment at runtime.
- Web Docker build args are public-only (anon key); never pass a server secret as a
  build arg (it would be inlined into the shipped bundle).

## Network & transport

- CORS allows only the exact origin(s) in `WEB_ORIGIN`.
- `helmet` sets security headers on the API; the nginx image sets
  `X-Content-Type-Options`, `X-Frame-Options`, and `Referrer-Policy` on the SPA.
- Never expose an unauthenticated Ollama endpoint publicly. In production, point
  `AI_PROVIDER` at a properly secured hosted inference endpoint.

## Input handling

- Uploads go through `multer` with MIME-type and size limits
  (`MAX_UPLOAD_BYTES`); scanned/empty extractions are rejected.
- All database access is through Prisma's query builder (parameterized) — no
  string-interpolated SQL.

## Deployment hardening checklist

- [ ] `NODE_ENV=production` on the API.
- [ ] `WEB_ORIGIN` set to the exact production web origin(s).
- [ ] `DATABASE_URL` (pooled) + `DIRECT_URL` (direct) set; migrations applied with
      `prisma migrate deploy` (never hand-edited).
- [ ] Supabase Auth redirect allow-list contains only your real origins.
- [ ] Service-role key present only on the API host (if used at all), never in the web build.
- [ ] `AI_PROVIDER` points at a secured hosted endpoint; no public Ollama port.
- [ ] TLS terminates in front of both services; cookies/tokens only over HTTPS.
- [ ] Run the review gate: `pnpm typecheck && pnpm lint && pnpm test && pnpm build`.

## Security review

A focused security review of the full codebase was run as part of Phase 6 (scope:
authorization/IDOR across every endpoint, auth bypass, assessment answer/scoring
leakage, injection (SQL/command/path/XXE), SSRF in the AI provider, secret handling,
and the Docker/compose/nginx infrastructure).

**Result: no high-confidence, concretely exploitable vulnerabilities.** Verified:

- **Authorization/IDOR:** every data endpoint is owner-scoped (directly by `ownerId`
  or through the parent relation chain); foreign ids return `404`. No cross-user path.
- **Auth:** `requireAuth` on every router; JWT validated remotely via Supabase; no
  client-supplied user id is ever trusted. Only `/healthz` and `/readyz` are public.
- **Assessment integrity:** pre-submission views strip `isCorrect`/rationale/
  explanation; results are refused for an in-progress attempt; scoring is pure and
  server-side; submitted selections are re-validated against the server-held answer.
- **Injection:** no interpolated raw SQL (only a static `SELECT 1` health probe);
  uploads use in-memory storage (no filesystem path from `originalname`); PDF/DOCX
  parsing uses default configs (no custom XML entity resolver).
- **Secrets:** service-role key is server-only; web build args are public (anon) only;
  `.dockerignore` excludes `.env*` (keeping `.env.example`); no hardcoded secrets.
- **SSRF/CORS:** Ollama base URL is env-derived (host/protocol not user-controlled);
  production CORS uses a fixed `WEB_ORIGIN` allow-list.

Defense-in-depth follow-ups (not vulnerabilities): set a per-deployment CSP on the
nginx image. Re-run the review on any change that adds an endpoint or touches auth,
scoring, or the serializer.


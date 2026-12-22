# Rivaro E2E (Playwright)

End-to-end persistence tests that prove the core promise — **your progress is
saved and survives refreshes, logouts, and new devices** — against a *live*
stack (web + API + Supabase, and Ollama for the AI-dependent flow).

These are intentionally **outside** the `pnpm test` gate (which stays fast and
hermetic). Run them on demand.

## Prerequisites

- The web app + API running and reachable (locally: `pnpm dev`).
- A **disposable** Supabase project with **email confirmation disabled**
  (Authentication → Providers → Email), so signup logs in immediately. These
  tests create real throwaway users.
- For the AI flow only: Ollama running with the configured model pulled.

## Run

```bash
cd e2e
pnpm install
pnpm install:browsers        # one-time: downloads Chromium

# Deterministic persistence (no AI):
E2E_BASE_URL=http://localhost:5173 pnpm test

# Include the full AI-dependent flow (slow; needs Ollama):
E2E_BASE_URL=http://localhost:5173 E2E_RUN_AI=1 pnpm test

pnpm report                  # open the HTML report
```

## Env

| Var | Default | Meaning |
|-----|---------|---------|
| `E2E_BASE_URL` | `http://localhost:5173` | Base URL of the running web app |
| `E2E_RUN_AI` | _(unset)_ | Set to `1` to run the AI-dependent full flow |
| `E2E_PASSWORD` | a built-in strong default | Password for the throwaway account |

## What's covered

- **auth persistence** (deterministic): register → hard reload stays signed in;
  logout → clear cookies (new-device simulation) → login lands back on the
  dashboard.
- **full preparation flow** (AI-gated): register → upload JD → analyze → approve
  → build roadmap → open topic → generate + take + submit an assessment →
  logout → relogin → the role and progress are still there.

> The AI-flow selectors follow the current UI copy; if you restyle a button
> label, update the matching `getByRole(... name: /.../)` here.

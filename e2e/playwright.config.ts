import { defineConfig, devices } from '@playwright/test';

/**
 * Playwright config for Rivaro's end-to-end persistence tests.
 *
 * These run against a LIVE stack (web + API + Supabase, and Ollama for the
 * AI-dependent flow) — they are deliberately NOT part of the pnpm workspace
 * `pnpm test` gate, which stays fast and hermetic. Point them at a running app:
 *
 *   E2E_BASE_URL=http://localhost:5173 pnpm --dir e2e test
 *
 * Every spec self-skips when the required env (base URL) is absent, so an
 * accidental run in CI without a stack is a clean skip rather than a failure.
 */
export default defineConfig({
  testDir: './tests',
  // AI generation (JD analysis, roadmap, questions) is slow on a local model.
  timeout: 180_000,
  expect: { timeout: 20_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'http://localhost:5173',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});

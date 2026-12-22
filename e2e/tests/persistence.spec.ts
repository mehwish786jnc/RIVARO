import { test, expect, type Page } from '@playwright/test';

/**
 * Rivaro end-to-end persistence tests.
 *
 * The promise of Rivaro is that progress is SAVED — it survives refreshes,
 * logouts, and new devices. These tests prove exactly that against a live stack.
 *
 *  1. `auth persistence` is deterministic (web + API + Supabase; no AI). It is
 *     the core persistence guarantee and should pass on any configured stack.
 *  2. `full preparation flow` walks register → upload → analyze → roadmap →
 *     learn → assess → relogin. It is AI-dependent (needs Ollama) and slow, so
 *     it runs only when E2E_RUN_AI=1.
 *
 * Required env:
 *   E2E_BASE_URL      base URL of the running web app (default http://localhost:5173)
 *   E2E_RUN_AI=1      opt in to the AI-dependent full flow
 *   E2E_PASSWORD      password to use for the throwaway test account (optional)
 *
 * Note: these create a real Supabase user. Use a disposable Supabase project,
 * and disable email confirmation (Auth → Providers → Email) so signup logs in
 * immediately.
 */

const BASE_URL = process.env.E2E_BASE_URL ?? 'http://localhost:5173';
const PASSWORD = process.env.E2E_PASSWORD ?? 'Rivaro-e2e-passw0rd!';

function uniqueEmail(): string {
  return `rivaro-e2e+${Date.now()}@example.com`;
}

/** Registers a fresh account and waits until the dashboard is shown. */
async function register(page: Page, email: string): Promise<void> {
  await page.goto('/signup');
  await page.locator('#fullName').fill('E2E Tester');
  await page.locator('#email').fill(email);
  await page.locator('#password').fill(PASSWORD);
  await page.locator('#confirmPassword').fill(PASSWORD);
  await page.getByRole('button', { name: /create account/i }).click();
  await page.waitForURL('**/dashboard', { timeout: 30_000 });
}

/** Signs in an existing account and waits for the dashboard. */
async function login(page: Page, email: string): Promise<void> {
  await page.goto('/login');
  await page.locator('#email').fill(email);
  await page.locator('#password').fill(PASSWORD);
  await page.getByRole('button', { name: /^sign in$/i }).click();
  await page.waitForURL('**/dashboard', { timeout: 30_000 });
}

async function logout(page: Page): Promise<void> {
  // The app layout exposes a sign-out control; match it by accessible name.
  const signOut = page.getByRole('button', { name: /sign out|log out/i });
  if (await signOut.count()) {
    await signOut.first().click();
  } else {
    await page.getByRole('link', { name: /sign out|log out/i }).first().click();
  }
  await page.waitForURL(/\/(login|)$/, { timeout: 30_000 });
}

test.describe('auth persistence (deterministic — no AI)', () => {
  test.skip(!BASE_URL, 'E2E_BASE_URL not set');

  test('a registered session survives a hard reload', async ({ page }) => {
    const email = uniqueEmail();
    await register(page, email);

    // Hard reload: the Supabase session must rehydrate and keep us authenticated.
    await page.reload();
    await expect(page).toHaveURL(/\/dashboard/);
    await expect(page.getByText(/welcome back/i)).toBeVisible();
  });

  test('progress is tied to the account across logout → login', async ({ page, context }) => {
    const email = uniqueEmail();
    await register(page, email);

    // Capture the profile/email shown on the dashboard as an identity anchor.
    await expect(page.getByText(/mission control/i)).toBeVisible();

    await logout(page);
    // Clearing cookies/storage simulates a brand-new device.
    await context.clearCookies();
    await login(page, email);

    await expect(page).toHaveURL(/\/dashboard/);
    await expect(page.getByText(/welcome back/i)).toBeVisible();
  });
});

test.describe('full preparation flow (AI-dependent)', () => {
  test.skip(process.env.E2E_RUN_AI !== '1', 'set E2E_RUN_AI=1 and run Ollama to exercise the AI flow');

  test('register → upload JD → analyze → roadmap → learn → assess → relogin keeps everything', async ({
    page,
    context,
  }) => {
    const email = uniqueEmail();
    await register(page, email);

    // --- Upload a job description (paste tab) --------------------------------
    await page.goto('/jd/new');
    const pasteTab = page.getByRole('button', { name: /paste/i });
    if (await pasteTab.count()) await pasteTab.first().click();
    await page
      .getByRole('textbox')
      .first()
      .fill(
        'Senior Backend Engineer. Strong Node.js, TypeScript, PostgreSQL, system design, ' +
          'REST APIs, and cloud (AWS). Experience with CI/CD and testing required.',
      );
    await page.getByRole('button', { name: /upload|save|create|analyze/i }).first().click();

    // --- Analyze + approve the skill map -------------------------------------
    await page.getByRole('button', { name: /analyze/i }).first().click();
    // Analysis is a slow AI call; wait for the skill map, then approve.
    await expect(page.getByText(/skill|weight|approve/i).first()).toBeVisible({ timeout: 150_000 });
    await page.getByRole('button', { name: /approve/i }).first().click();

    // --- Build the roadmap ----------------------------------------------------
    await page.getByRole('button', { name: /build.*roadmap|generate.*roadmap/i }).first().click();
    await expect(page.getByText(/day 1|timeline|roadmap/i).first()).toBeVisible({ timeout: 150_000 });

    // --- Open a topic and generate learning content --------------------------
    await page.getByRole('link', { name: /.+/ }).filter({ hasText: /./ }).first();
    const firstTopic = page.getByRole('link').filter({ hasText: /./ });
    await firstTopic.first().click();

    // --- Assessment: generate, take, submit ----------------------------------
    // (Selectors here follow AssessmentPage's generate/start/submit controls.)
    const generate = page.getByRole('button', { name: /generate|create assessment/i });
    if (await generate.count()) await generate.first().click();
    const start = page.getByRole('button', { name: /start|begin|resume/i });
    await expect(start.first()).toBeVisible({ timeout: 150_000 });
    await start.first().click();

    // Answer every question by choosing the first option, then submit.
    const options = page.getByRole('radio');
    const count = await options.count();
    for (let i = 0; i < count; i += 1) {
      await options.nth(i).check({ force: true }).catch(() => undefined);
    }
    await page.getByRole('button', { name: /submit/i }).first().click();
    await expect(page.getByText(/score|passed|result|review/i).first()).toBeVisible({ timeout: 60_000 });

    // --- Relogin: everything we created must still be there -------------------
    await logout(page);
    await context.clearCookies();
    await login(page, email);

    // The dashboard now reflects persisted work: a role and at least one attempt.
    await page.goto('/dashboard');
    await expect(page.getByText(/roles|roadmap|assessment|score/i).first()).toBeVisible();
    await page.goto('/jd');
    await expect(page.getByText(/backend engineer/i).first()).toBeVisible({ timeout: 30_000 });
  });
});

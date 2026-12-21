import { z } from 'zod';

/**
 * Validated client environment. Fails fast in development if a required
 * VITE_ variable is missing, with a clear message instead of a cryptic runtime
 * error deep inside the Supabase client.
 */
const EnvSchema = z.object({
  VITE_SUPABASE_URL: z.string().url(),
  VITE_SUPABASE_ANON_KEY: z.string().min(1),
  VITE_API_BASE_URL: z.string().url().default('http://localhost:4000'),
});

const parsed = EnvSchema.safeParse(import.meta.env);

if (!parsed.success) {
  const issues = parsed.error.issues
    .map((i) => `  - ${i.path.join('.')}: ${i.message}`)
    .join('\n');
  throw new Error(
    `Invalid web environment configuration:\n${issues}\n\nCopy apps/web/.env.example to apps/web/.env and fill in the values.`,
  );
}

export const env = parsed.data;

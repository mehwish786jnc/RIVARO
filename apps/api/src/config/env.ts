import { config as loadEnv } from 'dotenv';
import { z } from 'zod';

loadEnv();

/** Treat empty-string env vars as "not set" so optional fields fall back cleanly. */
const cleanedEnv: Record<string, string | undefined> = Object.fromEntries(
  Object.entries(process.env).map(([k, v]) => [k, v === '' ? undefined : v]),
);

/**
 * Centralized, validated environment configuration.
 * The process refuses to start if required variables are missing or malformed,
 * so misconfiguration fails loudly at boot instead of at the first request.
 */
const EnvSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),
  PORT: z.coerce.number().int().positive().default(4000),

  // Database (Supabase Postgres). DIRECT_URL is optional; falls back to DATABASE_URL.
  DATABASE_URL: z.string().url({ message: 'DATABASE_URL must be a valid Postgres URL' }),
  DIRECT_URL: z.string().url().optional(),

  // Supabase Auth — API uses these to verify user JWTs and (optionally) admin ops.
  SUPABASE_URL: z.string().url(),
  SUPABASE_ANON_KEY: z.string().min(1),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1).optional(),

  // AI provider. `ollama` (local, self-hosted) for development; `groq` (hosted,
  // free API) for deployments without a self-hosted model. The rest of the app
  // depends only on the AIProvider interface, so this switch is the only choice.
  AI_PROVIDER: z.enum(['ollama', 'groq']).default('ollama'),
  OLLAMA_BASE_URL: z.string().url().default('http://localhost:11434'),
  OLLAMA_MODEL: z.string().min(1).default('llama3'),
  // Groq (OpenAI-compatible). GROQ_API_KEY is required only when AI_PROVIDER=groq
  // (validated at provider construction, not here, so dev without a key still boots).
  GROQ_API_KEY: z.string().min(1).optional(),
  GROQ_BASE_URL: z.string().url().default('https://api.groq.com/openai/v1'),
  GROQ_MODEL: z.string().min(1).default('llama-3.3-70b-versatile'),
  AI_TIMEOUT_MS: z.coerce.number().int().positive().default(120_000),
  AI_MAX_RETRIES: z.coerce.number().int().min(0).default(1),

  // CORS — comma-separated list of allowed web origins.
  WEB_ORIGIN: z.string().default('http://localhost:5173'),

  // Uploads
  MAX_UPLOAD_BYTES: z.coerce.number().int().positive().default(5 * 1024 * 1024),
});

const parsed = EnvSchema.safeParse(cleanedEnv);

if (!parsed.success) {
  const issues = parsed.error.issues
    .map((i) => `  - ${i.path.join('.')}: ${i.message}`)
    .join('\n');
  console.error(
    `\n✖ Invalid environment configuration:\n${issues}\n\nCopy apps/api/.env.example to apps/api/.env and fill in the values.\n`,
  );
  process.exit(1);
}

const raw = parsed.data;

export const env = {
  ...raw,
  isProd: raw.NODE_ENV === 'production',
  isTest: raw.NODE_ENV === 'test',
  directUrl: raw.DIRECT_URL ?? raw.DATABASE_URL,
  webOrigins: raw.WEB_ORIGIN.split(',').map((o) => o.trim()).filter(Boolean),
};

export type Env = typeof env;

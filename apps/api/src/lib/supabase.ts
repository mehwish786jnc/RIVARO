import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { env } from '../config/env.js';

/**
 * Supabase client used by the API to VERIFY user access tokens.
 * We never use this to sign users in — that happens in the browser with the
 * anon key. Here we only call `auth.getUser(jwt)` to validate incoming tokens.
 */
export const supabaseAuth: SupabaseClient = createClient(
  env.SUPABASE_URL,
  env.SUPABASE_ANON_KEY,
  { auth: { persistSession: false, autoRefreshToken: false } },
);

/**
 * Optional service-role client for privileged server-side operations
 * (e.g. deleting a user). Only available when the service-role key is set.
 * NEVER expose this client or its key outside the server.
 */
export const supabaseAdmin: SupabaseClient | null = env.SUPABASE_SERVICE_ROLE_KEY
  ? createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    })
  : null;

import { createClient } from '@supabase/supabase-js';
import { env } from './env';

/**
 * Browser Supabase client (anon key). Handles sign-up, login, logout, password
 * recovery and session persistence. The session is stored and auto-refreshed,
 * so a page refresh or a new tab restores the user without re-login.
 */
export const supabase = createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_ANON_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});

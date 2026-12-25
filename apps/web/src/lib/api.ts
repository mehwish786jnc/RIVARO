import axios, { AxiosError } from 'axios';
import { env } from './env';
import { supabase } from './supabase';

/**
 * Axios instance for the Rivaro API. A request interceptor attaches the current
 * Supabase access token so every call is authenticated server-side.
 */
export const api = axios.create({
  baseURL: `${env.VITE_API_BASE_URL}/api`,
  // AI endpoints are slow: a generation can take one attempt (~80s on a local
  // model) plus a corrective retry. Keep this ABOVE the API's worst case
  // (AI_TIMEOUT_MS × (1 + AI_MAX_RETRIES) = 120s × 2 = 240s) so a legitimately
  // slow generation completes and a real failure surfaces as the server's
  // error envelope rather than a generic browser timeout.
  timeout: 255_000,
});

api.interceptors.request.use(async (config) => {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (session?.access_token) {
    config.headers.Authorization = `Bearer ${session.access_token}`;
  }
  return config;
});

export type ApiErrorShape = {
  code: string;
  message: string;
  details?: unknown;
};

/** Normalizes an axios error into a user-presentable message + code. */
export function toApiError(err: unknown): ApiErrorShape {
  if (err instanceof AxiosError) {
    const payload = err.response?.data as { error?: ApiErrorShape } | undefined;
    if (payload?.error) return payload.error;
    if (err.code === 'ECONNABORTED') {
      return { code: 'TIMEOUT', message: 'The request timed out. Please try again.' };
    }
    return {
      code: 'NETWORK',
      message: 'Could not reach the server. Check your connection and try again.',
    };
  }
  return { code: 'UNKNOWN', message: 'An unexpected error occurred.' };
}

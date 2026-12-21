import axios, { AxiosError } from 'axios';
import { env } from './env';
import { supabase } from './supabase';

/**
 * Axios instance for the Rivaro API. A request interceptor attaches the current
 * Supabase access token so every call is authenticated server-side.
 */
export const api = axios.create({
  baseURL: `${env.VITE_API_BASE_URL}/api`,
  timeout: 150_000, // AI endpoints can be slow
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

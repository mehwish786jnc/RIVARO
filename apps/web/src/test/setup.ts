import '@testing-library/jest-dom/vitest';

// Provide dummy env so modules that read import.meta.env don't throw in tests.
Object.assign(import.meta.env, {
  VITE_SUPABASE_URL: 'https://test.supabase.co',
  VITE_SUPABASE_ANON_KEY: 'test-anon-key',
  VITE_API_BASE_URL: 'http://localhost:4000',
});

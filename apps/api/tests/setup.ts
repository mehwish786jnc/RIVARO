// Test environment defaults — set BEFORE any module reads env.
// These are dummy values so the env validator passes; tests that hit real
// infrastructure are skipped unless the corresponding services are available.
process.env.NODE_ENV = 'test';
process.env.PORT ??= '4100';
process.env.DATABASE_URL ??= 'postgresql://test:test@localhost:5432/rivaro_test';
process.env.DIRECT_URL ??= 'postgresql://test:test@localhost:5432/rivaro_test';
process.env.SUPABASE_URL ??= 'https://test.supabase.co';
process.env.SUPABASE_ANON_KEY ??= 'test-anon-key';
process.env.OLLAMA_BASE_URL ??= 'http://localhost:11434';
process.env.OLLAMA_MODEL ??= 'llama3';
process.env.WEB_ORIGIN ??= 'http://localhost:5173';

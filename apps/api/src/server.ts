import { createApp } from './app.js';
import { env } from './config/env.js';
import { logger } from './lib/logger.js';
import { prisma } from './lib/prisma.js';

const app = createApp();

const server = app.listen(env.PORT, () => {
  logger.info(
    `🚀 Rivaro API listening on http://localhost:${env.PORT} (${env.NODE_ENV})`,
  );
  logger.info(`   AI provider: ${env.AI_PROVIDER} → ${env.OLLAMA_MODEL} @ ${env.OLLAMA_BASE_URL}`);
});

// Node's default keepAliveTimeout is 5s. A client can reuse a keep-alive socket
// that has sat idle longer than that (e.g. the user reads the "Generate
// assessment" page, then clicks) — the server has already closed it, so the
// request lands on a dead socket and is reset (ECONNRESET). Browsers retry
// idempotent GETs but NOT a POST, so the POST surfaces as a bare network error.
// Raise the idle window well past realistic human dwell time; headersTimeout
// must stay greater than keepAliveTimeout.
server.keepAliveTimeout = 120_000;
server.headersTimeout = 125_000;

async function shutdown(signal: string) {
  logger.info(`${signal} received — shutting down`);
  server.close(() => {
    void prisma.$disconnect().finally(() => process.exit(0));
  });
  // Force-exit if graceful shutdown stalls.
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('SIGINT', () => void shutdown('SIGINT'));

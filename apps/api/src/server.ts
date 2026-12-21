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

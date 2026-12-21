import { PrismaClient } from '@prisma/client';
import { env } from '../config/env.js';

/**
 * Single shared Prisma client. In development we attach it to globalThis so that
 * tsx hot-reloads don't exhaust the connection pool.
 */
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: env.isProd ? ['warn', 'error'] : ['warn', 'error'],
  });

if (!env.isProd) {
  globalForPrisma.prisma = prisma;
}

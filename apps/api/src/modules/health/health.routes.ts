import { Router } from 'express';
import { prisma } from '../../lib/prisma.js';
import { env } from '../../config/env.js';
import { asyncHandler } from '../../lib/async-handler.js';

export const healthRouter: Router = Router();

// Liveness — process is up.
healthRouter.get('/healthz', (_req, res) => {
  res.json({ status: 'ok', service: 'rivaro-api', time: new Date().toISOString() });
});

// Readiness — dependencies reachable. Used by Render health checks.
healthRouter.get(
  '/readyz',
  asyncHandler(async (_req, res) => {
    const checks: Record<string, 'ok' | 'error'> = {};
    try {
      await prisma.$queryRaw`SELECT 1`;
      checks.database = 'ok';
    } catch {
      checks.database = 'error';
    }

    let ai: 'ok' | 'error' = 'error';
    try {
      const controller = new AbortController();
      const t = setTimeout(() => controller.abort(), 2000);
      const resp = await fetch(`${env.OLLAMA_BASE_URL}/api/tags`, {
        signal: controller.signal,
      });
      clearTimeout(t);
      ai = resp.ok ? 'ok' : 'error';
    } catch {
      ai = 'error';
    }
    checks.ai = ai;

    const healthy = checks.database === 'ok';
    res.status(healthy ? 200 : 503).json({ status: healthy ? 'ready' : 'degraded', checks });
  }),
);

export default healthRouter;

import express from 'express';
import type { Express } from 'express';
import helmet from 'helmet';
import cors from 'cors';
import { pinoHttp } from 'pino-http';
import { env } from './config/env.js';
import { logger } from './lib/logger.js';
import { apiRouter } from './routes.js';
import { healthRouter } from './modules/health/health.routes.js';
import { apiRateLimiter } from './middleware/rate-limit.js';
import { errorHandler, notFoundHandler } from './middleware/error.js';

export function createApp(): Express {
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use(helmet());
  app.use(
    cors({
      // In development, accept any localhost/127.0.0.1 port so Vite picking an
      // alternate port (5174, 5175, …) never breaks the app. Production uses the
      // strict WEB_ORIGIN allowlist.
      origin: env.isProd
        ? env.webOrigins
        : (origin, cb) => {
            if (!origin || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) {
              cb(null, true);
            } else {
              cb(null, false);
            }
          },
      credentials: true,
    }),
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true }));
  app.use(pinoHttp({ logger, autoLogging: !env.isTest }));

  // Health checks are unauthenticated and unthrottled.
  app.use('/', healthRouter);

  // Everything under /api shares the baseline rate limiter.
  app.use('/api', apiRateLimiter, apiRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

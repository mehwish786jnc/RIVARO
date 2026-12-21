import rateLimit from 'express-rate-limit';
import { ApiError } from '../lib/errors.js';

/** Baseline limiter for the whole API surface. */
export const apiRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: () => {
    throw ApiError.tooMany();
  },
});

/** Tighter limiter for expensive AI / upload endpoints (applied per-route later). */
export const heavyRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: () => {
    throw ApiError.tooMany('Too many AI requests — please wait a moment');
  },
});

import type { NextFunction, Request, Response } from 'express';

/**
 * Wraps an async route handler so that rejected promises are forwarded to the
 * Express error middleware instead of crashing the process.
 */
export function asyncHandler<T extends Request = Request>(
  fn: (req: T, res: Response, next: NextFunction) => Promise<unknown>,
) {
  return (req: Request, res: Response, next: NextFunction) => {
    void Promise.resolve(fn(req as T, res, next)).catch(next);
  };
}

import { Router } from 'express';
import { authRouter } from './modules/auth/auth.routes.js';

/**
 * Aggregates all versioned API routes under /api.
 * New modules (jd, analysis, preparation, learning, assessments, dashboard)
 * are mounted here as later phases land.
 */
export const apiRouter: Router = Router();

apiRouter.use('/auth', authRouter);

export default apiRouter;

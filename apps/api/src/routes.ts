import { Router } from 'express';
import { authRouter } from './modules/auth/auth.routes.js';
import { jdRouter } from './modules/jd/jd.routes.js';
import { planRouter, topicRouter } from './modules/prep/prep.routes.js';
import {
  topicAssessmentRouter,
  attemptRouter,
  assessmentsRouter,
} from './modules/assessment/assessment.routes.js';
import { dashboardRouter } from './modules/dashboard/dashboard.routes.js';

/**
 * Aggregates all versioned API routes under /api.
 */
export const apiRouter: Router = Router();

apiRouter.use('/auth', authRouter);
apiRouter.use('/jd', jdRouter);
apiRouter.use('/jd/:jobId/plan', planRouter);
apiRouter.use('/topics', topicRouter);
apiRouter.use('/topics/:topicId/assessment', topicAssessmentRouter);
apiRouter.use('/attempts', attemptRouter);
apiRouter.use('/assessments', assessmentsRouter);
apiRouter.use('/dashboard', dashboardRouter);

export default apiRouter;

import { Router } from 'express';
import { asyncHandler } from '../../lib/async-handler.js';
import { requireAuth, getUser } from '../../middleware/auth.js';
import { getDashboard } from './dashboard.service.js';

// ---------------------------------------------------------------------------
// Dashboard router — mounted at /api/dashboard
// ---------------------------------------------------------------------------

export const dashboardRouter: Router = Router();
dashboardRouter.use(requireAuth);

// GET /api/dashboard — aggregated, owner-scoped progress + analytics.
dashboardRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const user = getUser(req);
    const dashboard = await getDashboard(user.id);
    res.json({ dashboard });
  }),
);

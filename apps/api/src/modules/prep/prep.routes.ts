import { Router } from 'express';
import { GeneratePlanSchema, UpdatePlanSchema, UpdateTopicProgressSchema } from '@rivaro/shared';
import { asyncHandler } from '../../lib/async-handler.js';
import { ApiError } from '../../lib/errors.js';
import { requireAuth, getUser } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import {
  findPlan,
  generatePlan,
  updatePlan,
  replanFromToday,
} from './prep.plan.service.js';
import { getTopic, generateLearning, setTopicProgress } from './prep.learning.service.js';

/** Reads a required route parameter, narrowing it to a non-empty string. */
function routeParam(req: { params: Record<string, string | undefined> }, key: string): string {
  const value = req.params[key];
  if (!value) throw ApiError.badRequest(`Missing ${key}`);
  return value;
}

// ---------------------------------------------------------------------------
// Plan router — mounted at /api/jd/:jobId/plan (mergeParams for :jobId)
// ---------------------------------------------------------------------------

export const planRouter: Router = Router({ mergeParams: true });
planRouter.use(requireAuth);

// GET /api/jd/:jobId/plan — the roadmap, or null if not generated yet.
planRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const user = getUser(req);
    const plan = await findPlan(user.id, routeParam(req, 'jobId'));
    res.json({ plan });
  }),
);

// POST /api/jd/:jobId/plan — generate (or regenerate) the roadmap.
planRouter.post(
  '/',
  asyncHandler(async (req, res) => {
    const user = getUser(req);
    const input = GeneratePlanSchema.parse(req.body ?? {});
    const plan = await generatePlan(user.id, routeParam(req, 'jobId'), input);
    res.status(201).json({ plan });
  }),
);

// PUT /api/jd/:jobId/plan — change dates/hours and reschedule (keeps progress).
planRouter.put(
  '/',
  validate({ body: UpdatePlanSchema }),
  asyncHandler(async (req, res) => {
    const user = getUser(req);
    const plan = await updatePlan(user.id, routeParam(req, 'jobId'), req.body);
    res.json({ plan });
  }),
);

// POST /api/jd/:jobId/plan/replan — redistribute remaining topics from today.
planRouter.post(
  '/replan',
  asyncHandler(async (req, res) => {
    const user = getUser(req);
    const plan = await replanFromToday(user.id, routeParam(req, 'jobId'));
    res.json({ plan });
  }),
);

// ---------------------------------------------------------------------------
// Topic router — mounted at /api/topics
// ---------------------------------------------------------------------------

export const topicRouter: Router = Router();
topicRouter.use(requireAuth);

// GET /api/topics/:topicId — topic detail + any generated learning content.
topicRouter.get(
  '/:topicId',
  asyncHandler(async (req, res) => {
    const user = getUser(req);
    const topic = await getTopic(user.id, routeParam(req, 'topicId'));
    res.json({ topic });
  }),
);

// POST /api/topics/:topicId/learn — generate learning content (lazy, slow).
topicRouter.post(
  '/:topicId/learn',
  asyncHandler(async (req, res) => {
    const user = getUser(req);
    const force = req.query.force === 'true';
    const topic = await generateLearning(user.id, routeParam(req, 'topicId'), { force });
    res.json({ topic });
  }),
);

// PUT /api/topics/:topicId/progress — set the user's status for a topic.
topicRouter.put(
  '/:topicId/progress',
  validate({ body: UpdateTopicProgressSchema }),
  asyncHandler(async (req, res) => {
    const user = getUser(req);
    const topic = await setTopicProgress(user.id, routeParam(req, 'topicId'), req.body.status);
    res.json({ topic });
  }),
);

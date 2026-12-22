import { Router } from 'express';
import { GenerateAssessmentSchema, SaveAnswersSchema, SubmitAttemptSchema } from '@rivaro/shared';
import { asyncHandler } from '../../lib/async-handler.js';
import { ApiError } from '../../lib/errors.js';
import { requireAuth, getUser } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import {
  getAssessment,
  generateAssessment,
  startOrResumeAttempt,
  getAttemptPayload,
  saveAnswers,
  submitAttempt,
  listAssessments,
} from './assessment.service.js';

/** Reads a required route parameter, narrowing it to a non-empty string. */
function routeParam(req: { params: Record<string, string | undefined> }, key: string): string {
  const value = req.params[key];
  if (!value) throw ApiError.badRequest(`Missing ${key}`);
  return value;
}

// ---------------------------------------------------------------------------
// Topic assessment router — mounted at /api/topics/:topicId/assessment
// ---------------------------------------------------------------------------

export const topicAssessmentRouter: Router = Router({ mergeParams: true });
topicAssessmentRouter.use(requireAuth);

// GET /api/topics/:topicId/assessment — overview + attempt history (null if none).
topicAssessmentRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const user = getUser(req);
    const assessment = await getAssessment(user.id, routeParam(req, 'topicId'));
    res.json({ assessment });
  }),
);

// POST /api/topics/:topicId/assessment — generate (or regenerate) the questions.
topicAssessmentRouter.post(
  '/',
  asyncHandler(async (req, res) => {
    const user = getUser(req);
    const input = GenerateAssessmentSchema.parse(req.body ?? {});
    const assessment = await generateAssessment(user.id, routeParam(req, 'topicId'), input);
    res.status(201).json({ assessment });
  }),
);

// POST /api/topics/:topicId/assessment/attempts — start or resume an attempt.
topicAssessmentRouter.post(
  '/attempts',
  asyncHandler(async (req, res) => {
    const user = getUser(req);
    const attempt = await startOrResumeAttempt(user.id, routeParam(req, 'topicId'));
    res.status(201).json({ attempt });
  }),
);

// ---------------------------------------------------------------------------
// Attempt router — mounted at /api/attempts
// ---------------------------------------------------------------------------

export const attemptRouter: Router = Router();
attemptRouter.use(requireAuth);

// GET /api/attempts/:attemptId — in-progress attempt (no answers) or full results.
attemptRouter.get(
  '/:attemptId',
  asyncHandler(async (req, res) => {
    const user = getUser(req);
    const payload = await getAttemptPayload(user.id, routeParam(req, 'attemptId'));
    res.json(payload);
  }),
);

// PUT /api/attempts/:attemptId/answers — autosave progress (resume support).
attemptRouter.put(
  '/:attemptId/answers',
  validate({ body: SaveAnswersSchema }),
  asyncHandler(async (req, res) => {
    const user = getUser(req);
    const attempt = await saveAnswers(user.id, routeParam(req, 'attemptId'), req.body);
    res.json({ attempt });
  }),
);

// POST /api/attempts/:attemptId/submit — atomic, server-authoritative scoring.
attemptRouter.post(
  '/:attemptId/submit',
  validate({ body: SubmitAttemptSchema }),
  asyncHandler(async (req, res) => {
    const user = getUser(req);
    const result = await submitAttempt(user.id, routeParam(req, 'attemptId'), req.body);
    res.json({ result });
  }),
);

// ---------------------------------------------------------------------------
// Assessments hub router — mounted at /api/assessments
// ---------------------------------------------------------------------------

export const assessmentsRouter: Router = Router();
assessmentsRouter.use(requireAuth);

// GET /api/assessments — every assessment the user has, with scores + history.
assessmentsRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const user = getUser(req);
    const assessments = await listAssessments(user.id);
    res.json({ assessments });
  }),
);

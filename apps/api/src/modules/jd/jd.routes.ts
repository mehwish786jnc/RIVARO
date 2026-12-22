import { Router, type RequestHandler } from 'express';
import multer from 'multer';
import { CreateJDSchema, UpdateAnalysisSchema } from '@rivaro/shared';
import { env } from '../../config/env.js';
import { asyncHandler } from '../../lib/async-handler.js';
import { ApiError } from '../../lib/errors.js';
import { extractText } from '../../lib/extract.js';
import { requireAuth, getUser } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import {
  createJobDescription,
  deleteJobDescription,
  getJobDescriptionOrThrow,
  listJobDescriptions,
} from './jd.service.js';
import {
  approveAnalysis,
  runAnalysis,
  updateAnalysis,
} from './jd.analysis.service.js';
import { toJDView } from './jd.serialize.js';

export const jdRouter: Router = Router();

// All JD routes require an authenticated, provisioned profile.
jdRouter.use(requireAuth);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: env.MAX_UPLOAD_BYTES, files: 1 },
});

/**
 * Wraps multer so its errors (notably LIMIT_FILE_SIZE) become our standard
 * JSON error envelope instead of an opaque 500.
 */
function uploadSingle(field: string): RequestHandler {
  const mw = upload.single(field);
  return (req, res, next) => {
    mw(req, res, (err: unknown) => {
      if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          const mb = Math.round(env.MAX_UPLOAD_BYTES / (1024 * 1024));
          return next(ApiError.badRequest(`File is too large. The limit is ${mb}MB.`));
        }
        return next(ApiError.badRequest(err.message));
      }
      if (err) return next(err);
      return next();
    });
  };
}

/** Multipart text fields arrive as strings; treat empty strings as absent. */
function stripEmpty(body: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(body ?? {})) {
    out[key] = value === '' ? undefined : value;
  }
  return out;
}

/** Reads a required route parameter, narrowing it to a non-empty string. */
function routeId(req: { params: Record<string, string | undefined> }): string {
  const id = req.params.id;
  if (!id) throw ApiError.badRequest('Missing id');
  return id;
}

// GET /api/jd — list the current user's job descriptions.
jdRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const user = getUser(req);
    const items = await listJobDescriptions(user.id);
    res.json({ jobDescriptions: items.map((jd) => toJDView(jd)) });
  }),
);

// POST /api/jd — create from an uploaded file OR pasted text.
jdRouter.post(
  '/',
  uploadSingle('file'),
  asyncHandler(async (req, res) => {
    const user = getUser(req);
    const meta = CreateJDSchema.parse(stripEmpty(req.body as Record<string, unknown>));

    let sourceType: 'PDF' | 'DOCX' | 'TEXT';
    let rawText: string;
    let fileName: string | null = null;
    let fileSize: number | null = null;

    if (req.file) {
      const extracted = await extractText(req.file);
      sourceType = extracted.sourceType;
      rawText = extracted.text;
      fileName = req.file.originalname;
      fileSize = req.file.size;
    } else if (meta.rawText) {
      sourceType = 'TEXT';
      rawText = meta.rawText;
    } else {
      throw ApiError.badRequest('Upload a file or paste the job description text.');
    }

    const jd = await createJobDescription(user.id, {
      title: meta.title ?? null,
      company: meta.company ?? null,
      sourceType,
      rawText,
      fileName,
      fileSize,
      interviewDate: meta.interviewDate ?? null,
      dailyHours: meta.dailyHours ?? null,
    });

    res.status(201).json({ jobDescription: toJDView(jd, { full: true }) });
  }),
);

// GET /api/jd/:id — full detail including extracted text + analysis.
jdRouter.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const user = getUser(req);
    const jd = await getJobDescriptionOrThrow(user.id, routeId(req));
    res.json({ jobDescription: toJDView(jd, { full: true }) });
  }),
);

// DELETE /api/jd/:id — remove the JD and everything cascading from it.
jdRouter.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const user = getUser(req);
    await deleteJobDescription(user.id, routeId(req));
    res.status(204).send();
  }),
);

// POST /api/jd/:id/analyze — run (or re-run) AI analysis into a skill map.
jdRouter.post(
  '/:id/analyze',
  asyncHandler(async (req, res) => {
    const user = getUser(req);
    const jd = await runAnalysis(user.id, routeId(req));
    res.json({ jobDescription: toJDView(jd, { full: true }) });
  }),
);

// PUT /api/jd/:id/analysis — edit the analysis/skill map before approval.
jdRouter.put(
  '/:id/analysis',
  validate({ body: UpdateAnalysisSchema }),
  asyncHandler(async (req, res) => {
    const user = getUser(req);
    const jd = await updateAnalysis(user.id, routeId(req), req.body);
    res.json({ jobDescription: toJDView(jd, { full: true }) });
  }),
);

// POST /api/jd/:id/analysis/approve — approve the skill map.
jdRouter.post(
  '/:id/analysis/approve',
  asyncHandler(async (req, res) => {
    const user = getUser(req);
    const jd = await approveAnalysis(user.id, routeId(req));
    res.json({ jobDescription: toJDView(jd, { full: true }) });
  }),
);

export default jdRouter;

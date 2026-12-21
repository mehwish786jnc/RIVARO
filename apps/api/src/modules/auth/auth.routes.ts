import { Router } from 'express';
import { UpdateProfileSchema } from '@rivaro/shared';
import { asyncHandler } from '../../lib/async-handler.js';
import { requireAuth, getUser } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { prisma } from '../../lib/prisma.js';

export const authRouter: Router = Router();

/**
 * Note on the auth model: registration, login, logout and password recovery
 * are performed in the browser via Supabase Auth (anon key). The API's job is
 * to validate the resulting access token and expose the local profile. Hence
 * there are no POST /register or /login endpoints here — those would duplicate
 * (and weaken) Supabase's hardened flows.
 */

// GET /api/auth/me — current user's profile (provisioned lazily by requireAuth).
authRouter.get(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = getUser(req);
    res.json({ user });
  }),
);

// PUT /api/auth/me — update editable profile fields.
authRouter.put(
  '/me',
  requireAuth,
  validate({ body: UpdateProfileSchema }),
  asyncHandler(async (req, res) => {
    const user = getUser(req);
    const updated = await prisma.userProfile.update({
      where: { id: user.id },
      data: req.body,
    });
    res.json({ user: updated });
  }),
);

export default authRouter;

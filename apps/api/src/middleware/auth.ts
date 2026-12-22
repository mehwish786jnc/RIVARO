import type { NextFunction, Request, Response } from 'express';
import type { UserProfile } from '@prisma/client';
import { supabaseAuth } from '../lib/supabase.js';
import { prisma } from '../lib/prisma.js';
import { ApiError } from '../lib/errors.js';
import { logger } from '../lib/logger.js';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      /** The authenticated user's local profile (set by requireAuth). */
      user?: UserProfile;
      /** The verified Supabase access token. */
      accessToken?: string;
    }
  }
}

/**
 * Verifies the Supabase access token on the Authorization header and lazily
 * provisions a local UserProfile row keyed by the Supabase user id.
 *
 * The browser authenticates against Supabase Auth (anon key) and sends the
 * resulting access token as `Authorization: Bearer <token>`. We validate it
 * here and attach the local profile to the request. Every downstream handler
 * can trust `req.user.id` as the resource owner.
 */
export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  try {
    const header = req.headers.authorization;
    if (!header || !header.startsWith('Bearer ')) {
      throw ApiError.unauthorized('Missing bearer token');
    }
    const token = header.slice('Bearer '.length).trim();
    if (!token) throw ApiError.unauthorized('Empty bearer token');

    const { data, error } = await supabaseAuth.auth.getUser(token);
    if (error || !data.user) {
      logger.warn(
        { reason: error?.message, status: error?.status },
        'Token verification failed',
      );
      throw ApiError.unauthorized('Invalid or expired session');
    }

    const { id, email } = data.user;
    // Lazy provisioning: first authenticated request creates the profile.
    const profile = await prisma.userProfile.upsert({
      where: { id },
      update: email ? { email } : {},
      create: { id, email: email ?? `${id}@no-email.local` },
    });

    req.user = profile;
    req.accessToken = token;
    next();
  } catch (err) {
    next(err);
  }
}

/** Convenience accessor that narrows the type after requireAuth. */
export function getUser(req: Request): UserProfile {
  if (!req.user) throw ApiError.unauthorized();
  return req.user;
}

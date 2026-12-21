import { z } from 'zod';

/** Shared request/response contracts used across API and web. */

export const UserProfileSchema = z.object({
  id: z.string(),
  email: z.string().email(),
  fullName: z.string().nullable(),
  targetRole: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type UserProfile = z.infer<typeof UserProfileSchema>;

export const UpdateProfileSchema = z.object({
  fullName: z.string().trim().min(1).max(120).optional(),
  targetRole: z.string().trim().max(120).optional(),
});
export type UpdateProfileInput = z.infer<typeof UpdateProfileSchema>;

/** Standard API error envelope. */
export const ApiErrorSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.unknown().optional(),
  }),
});
export type ApiError = z.infer<typeof ApiErrorSchema>;

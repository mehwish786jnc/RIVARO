import { z } from 'zod';

/**
 * Canonical enums. These MUST stay in sync with the Prisma enums in
 * apps/api/prisma/schema.prisma. They are the single source of truth for both
 * the API and the web client.
 */

export const SkillPriority = z.enum(['CRITICAL', 'HIGH', 'MEDIUM', 'LOW']);
export type SkillPriority = z.infer<typeof SkillPriority>;

export const TopicStatus = z.enum([
  'NOT_STARTED',
  'IN_PROGRESS',
  'COMPLETED',
  'NEEDS_REVISION',
]);
export type TopicStatus = z.infer<typeof TopicStatus>;

export const Difficulty = z.enum(['EASY', 'MEDIUM', 'HARD']);
export type Difficulty = z.infer<typeof Difficulty>;

export const AttemptStatus = z.enum(['IN_PROGRESS', 'SUBMITTED', 'ABANDONED']);
export type AttemptStatus = z.infer<typeof AttemptStatus>;

export const JDSourceType = z.enum(['PDF', 'DOCX', 'TEXT']);
export type JDSourceType = z.infer<typeof JDSourceType>;

export const AnalysisStatus = z.enum([
  'PENDING',
  'PROCESSING',
  'COMPLETE',
  'FAILED',
]);
export type AnalysisStatus = z.infer<typeof AnalysisStatus>;

/** Pass threshold for every assessment level, as a percentage. */
export const PASS_THRESHOLD = 85;

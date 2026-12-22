import { z } from 'zod';
import { SkillPriority, JDSourceType, AnalysisStatus } from './enums.js';

/**
 * Job-description + AI-analysis contracts shared by the API and web client.
 *
 * Two families of schema live here:
 *  - Request schemas (`CreateJDSchema`, `UpdateAnalysisSchema`) validate user
 *    input on the API and type forms on the web.
 *  - `AIJDAnalysisSchema` validates the *model's* structured JSON output before
 *    any of it is trusted or persisted. It is deliberately lenient (coercions +
 *    `.catch`) because local models are imperfect, while still guaranteeing the
 *    shape the rest of the system relies on.
 */

// ---------------------------------------------------------------------------
// Create a job description (file upload OR pasted text)
// ---------------------------------------------------------------------------

export const CreateJDSchema = z.object({
  title: z.string().trim().max(200).optional(),
  company: z.string().trim().max(200).optional(),
  interviewDate: z.coerce.date().optional(),
  dailyHours: z.coerce.number().positive().max(24).optional(),
  // Required only when no file is uploaded; enforced in the route handler.
  rawText: z.string().trim().min(1).max(50_000).optional(),
});
export type CreateJDInput = z.infer<typeof CreateJDSchema>;

// ---------------------------------------------------------------------------
// AI structured output (validated before trust)
// ---------------------------------------------------------------------------

const PRIORITY_VALUES = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'] as const;

function coercePriority(value: unknown): SkillPriority {
  if (typeof value === 'string') {
    const upper = value.trim().toUpperCase();
    if ((PRIORITY_VALUES as readonly string[]).includes(upper)) {
      return upper as SkillPriority;
    }
  }
  return 'MEDIUM';
}

function coerceBool(value: unknown): boolean {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') return value.trim().toLowerCase() === 'true';
  return true;
}

function coerceWeight(value: unknown): number {
  const n = typeof value === 'string' ? Number(value) : value;
  return typeof n === 'number' && Number.isFinite(n) && n > 0 ? n : 0;
}

function coerceCategory(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, 60) : null;
}

/** Keeps only non-empty string entries; anything else becomes an empty list. */
function coerceStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((v): v is string => typeof v === 'string')
    .map((v) => v.trim())
    .filter(Boolean);
}

/**
 * The model's output is lenient on input (coercions below) but produces a
 * concrete, trusted shape. A single required field — a non-empty `name` — is
 * the only thing that can fail a skill; everything else is coerced to a sane
 * default so an imperfect local model does not fail the whole analysis.
 */
export const AIAnalysisSkillSchema = z
  .object({
    name: z.string().trim().min(1).max(120),
    priority: z.unknown().optional(),
    weight: z.unknown().optional(),
    isExplicit: z.unknown().optional(),
    category: z.unknown().optional(),
  })
  .transform((s) => ({
    name: s.name,
    priority: coercePriority(s.priority),
    weight: coerceWeight(s.weight),
    isExplicit: coerceBool(s.isExplicit),
    category: coerceCategory(s.category),
  }));
export type AIAnalysisSkill = z.infer<typeof AIAnalysisSkillSchema>;

export const AIJDAnalysisSchema = z.object({
  jobTitle: z
    .unknown()
    .optional()
    .transform((v) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, 200) : null)),
  experienceYears: z
    .unknown()
    .optional()
    .transform((v) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, 80) : null)),
  summary: z.string().trim().min(1).max(4000),
  responsibilities: z.unknown().optional().transform(coerceStringArray),
  competencies: z.unknown().optional().transform(coerceStringArray),
  interviewTopics: z.unknown().optional().transform(coerceStringArray),
  skills: z.array(AIAnalysisSkillSchema).min(1).max(40),
});
export type AIJDAnalysis = z.infer<typeof AIJDAnalysisSchema>;

// ---------------------------------------------------------------------------
// Edit an analysis before approval
// ---------------------------------------------------------------------------

export const EditSkillSchema = z.object({
  name: z.string().trim().min(1).max(120),
  priority: SkillPriority.default('MEDIUM'),
  weight: z.number().min(0).max(100),
  isExplicit: z.boolean().default(true),
  category: z.string().trim().max(60).nullable().optional(),
});
export type EditSkillInput = z.infer<typeof EditSkillSchema>;

export const UpdateAnalysisSchema = z
  .object({
    jobTitle: z.string().trim().max(200).nullable().optional(),
    experienceYears: z.string().trim().max(80).nullable().optional(),
    summary: z.string().trim().max(4000).optional(),
    skills: z.array(EditSkillSchema).min(1).max(40).optional(),
  })
  .refine((v) => Object.keys(v).length > 0, {
    message: 'Provide at least one field to update',
  });
export type UpdateAnalysisInput = z.infer<typeof UpdateAnalysisSchema>;

// ---------------------------------------------------------------------------
// Response views (what the API returns, what the web consumes)
// ---------------------------------------------------------------------------

export interface SkillView {
  id: string;
  name: string;
  priority: SkillPriority;
  weight: number;
  isExplicit: boolean;
  category: string | null;
  order: number;
}

export interface JDAnalysisView {
  id: string;
  status: AnalysisStatus;
  jobTitle: string | null;
  experienceYears: string | null;
  summary: string | null;
  responsibilities: string[];
  competencies: string[];
  interviewTopics: string[];
  model: string | null;
  approved: boolean;
  skills: SkillView[];
  createdAt: string;
  updatedAt: string;
}

export interface JobDescriptionView {
  id: string;
  title: string | null;
  company: string | null;
  sourceType: JDSourceType;
  fileName: string | null;
  fileSize: number | null;
  interviewDate: string | null;
  dailyHours: number | null;
  rawTextPreview: string;
  /** Full extracted text — present only on the detail endpoint. */
  rawText?: string;
  createdAt: string;
  updatedAt: string;
  analysis: JDAnalysisView | null;
}

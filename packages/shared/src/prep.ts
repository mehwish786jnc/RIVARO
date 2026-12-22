import { z } from 'zod';
import { SkillPriority, TopicStatus, Difficulty } from './enums.js';

/**
 * Preparation-plan (roadmap) + learning contracts shared by the API and web.
 *
 * As with the JD module, three families live here:
 *  - Request schemas validate user input (generate/update plan, set progress).
 *  - AI-output schemas (`AITopicPlanSchema`, `AILearningContentSchema`) validate
 *    the *model's* structured JSON before any of it is trusted or persisted.
 *    They are deliberately lenient (coercions) because local models are
 *    imperfect, while still guaranteeing the shape the system relies on.
 *  - Response views describe exactly what the API returns to the web client.
 */

// ---------------------------------------------------------------------------
// Shared coercers (lenient AI-output normalisation)
// ---------------------------------------------------------------------------

const DIFFICULTY_VALUES = ['EASY', 'MEDIUM', 'HARD'] as const;

function coerceDifficulty(value: unknown): z.infer<typeof Difficulty> {
  if (typeof value === 'string') {
    const upper = value.trim().toUpperCase();
    if ((DIFFICULTY_VALUES as readonly string[]).includes(upper)) {
      return upper as z.infer<typeof Difficulty>;
    }
  }
  return 'MEDIUM';
}

function coerceMinutes(value: unknown): number {
  const n = typeof value === 'string' ? Number(value) : value;
  if (typeof n !== 'number' || !Number.isFinite(n)) return 45;
  return Math.min(180, Math.max(10, Math.round(n)));
}

function coerceStringArray(value: unknown, max = 12): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((v): v is string => typeof v === 'string')
    .map((v) => v.trim())
    .filter(Boolean)
    .slice(0, max);
}

// ---------------------------------------------------------------------------
// AI output — topic breakdown for the skill map
// ---------------------------------------------------------------------------

export const AITopicSchema = z
  .object({
    skillName: z.unknown().optional(),
    name: z.string().trim().min(1).max(160),
    overview: z.unknown().optional(),
    difficulty: z.unknown().optional(),
    estimatedMinutes: z.unknown().optional(),
    learningObjectives: z.unknown().optional(),
    subtopics: z.unknown().optional(),
  })
  .transform((t) => ({
    skillName: typeof t.skillName === 'string' ? t.skillName.trim().slice(0, 120) : '',
    name: t.name.slice(0, 160),
    overview:
      typeof t.overview === 'string' && t.overview.trim()
        ? t.overview.trim().slice(0, 2000)
        : null,
    difficulty: coerceDifficulty(t.difficulty),
    estimatedMinutes: coerceMinutes(t.estimatedMinutes),
    learningObjectives: coerceStringArray(t.learningObjectives, 6),
    subtopics: coerceStringArray(t.subtopics, 8),
  }));
export type AITopic = z.infer<typeof AITopicSchema>;

export const AITopicPlanSchema = z.object({
  topics: z.array(AITopicSchema).min(1).max(40),
});
export type AITopicPlan = z.infer<typeof AITopicPlanSchema>;

// ---------------------------------------------------------------------------
// AI output — learning content for one topic
// ---------------------------------------------------------------------------

const LEARNING_KINDS = ['overview', 'explanation', 'example', 'scenario', 'keypoints'] as const;

function coerceKind(value: unknown): string {
  if (typeof value === 'string') {
    const lower = value.trim().toLowerCase();
    if ((LEARNING_KINDS as readonly string[]).includes(lower)) return lower;
  }
  return 'explanation';
}

export const AILearningSectionSchema = z
  .object({
    kind: z.unknown().optional(),
    title: z.unknown().optional(),
    content: z.string().trim().min(1).max(8000),
  })
  .transform((s) => ({
    kind: coerceKind(s.kind),
    title: typeof s.title === 'string' && s.title.trim() ? s.title.trim().slice(0, 160) : null,
    content: s.content.slice(0, 8000),
  }));
export type AILearningSection = z.infer<typeof AILearningSectionSchema>;

export const AILearningContentSchema = z.object({
  sections: z.array(AILearningSectionSchema).min(1).max(8),
});
export type AILearningContent = z.infer<typeof AILearningContentSchema>;

// ---------------------------------------------------------------------------
// Request schemas
// ---------------------------------------------------------------------------

/** Generate (or regenerate) the roadmap. All fields optional — sensible
 *  defaults come from the job description (interview date, daily hours). */
export const GeneratePlanSchema = z.object({
  startDate: z.coerce.date().optional(),
  interviewDate: z.coerce.date().optional(),
  dailyHours: z.coerce.number().positive().max(24).optional(),
  /** Force regeneration of topics from the skill map (default: reuse existing). */
  regenerateTopics: z.coerce.boolean().optional(),
});
export type GeneratePlanInput = z.infer<typeof GeneratePlanSchema>;

export const UpdatePlanSchema = z
  .object({
    startDate: z.coerce.date().optional(),
    interviewDate: z.coerce.date().optional(),
    dailyHours: z.coerce.number().positive().max(24).optional(),
  })
  .refine((v) => Object.keys(v).length > 0, {
    message: 'Provide at least one field to update',
  });
export type UpdatePlanInput = z.infer<typeof UpdatePlanSchema>;

export const UpdateTopicProgressSchema = z.object({
  status: TopicStatus,
});
export type UpdateTopicProgressInput = z.infer<typeof UpdateTopicProgressSchema>;

// ---------------------------------------------------------------------------
// Response views
// ---------------------------------------------------------------------------

export interface SubtopicView {
  id: string;
  name: string;
  order: number;
}

export interface LearningResourceView {
  id: string;
  kind: string;
  title: string | null;
  content: string;
  order: number;
}

export interface TopicView {
  id: string;
  skillId: string;
  skillName: string;
  name: string;
  overview: string | null;
  priority: z.infer<typeof SkillPriority>;
  difficulty: z.infer<typeof Difficulty>;
  estimatedMinutes: number;
  learningObjectives: string[];
  order: number;
  status: z.infer<typeof TopicStatus>;
  subtopics: SubtopicView[];
  /** Present only on the topic detail endpoint. */
  resources?: LearningResourceView[];
  hasContent: boolean;
}

export interface DayTopicView {
  topicId: string;
  name: string;
  skillName: string;
  priority: z.infer<typeof SkillPriority>;
  difficulty: z.infer<typeof Difficulty>;
  estimatedMinutes: number;
  status: z.infer<typeof TopicStatus>;
  order: number;
}

export interface PreparationDayView {
  id: string;
  dayNumber: number;
  date: string;
  focusSummary: string | null;
  totalMinutes: number;
  /** A reserved review/rest/catch-up day (no topics scheduled). */
  isBuffer: boolean;
  topics: DayTopicView[];
}

export interface PlanStatsView {
  totalTopics: number;
  completed: number;
  inProgress: number;
  needsRevision: number;
  totalMinutes: number;
  completionPct: number;
}

export interface PreparationPlanView {
  id: string;
  jobDescriptionId: string;
  jobTitle: string | null;
  startDate: string;
  interviewDate: string;
  dailyHours: number;
  totalDays: number;
  /** True when the content needs more hours/day than the user has available. */
  overCapacity: boolean;
  stats: PlanStatsView;
  days: PreparationDayView[];
}

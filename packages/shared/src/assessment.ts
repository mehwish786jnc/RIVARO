import { z } from 'zod';
import { Difficulty, AttemptStatus, TopicStatus } from './enums.js';

/**
 * Assessment-engine contracts shared by the API and web (Phase 4).
 *
 * Same three families as the other modules:
 *  - AI-output schemas validate the MODEL's structured JSON before any of it is
 *    trusted. They are deliberately lenient (coercions) because local models are
 *    imperfect; the *correctness* invariants the engine relies on (exactly one
 *    correct option, non-empty explanation, de-duplication) are enforced
 *    server-side in `assessment.validate.ts`, never here.
 *  - Request schemas validate user input (generate, save answers, submit).
 *  - Response views describe exactly what the API returns.
 *
 * SECURITY: the pre-submission views (`QuestionView`, `AnswerOptionView`,
 * `AttemptView`) intentionally OMIT `isCorrect`, option `rationale`, and the
 * question `explanation`. Correct answers are never serialized to a client
 * before the attempt is submitted — the API has separate result views for that.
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

/** Lenient truthiness for a model's "isCorrect" flag (bool / 1 / "true" / "yes"). */
function coerceBool(value: unknown): boolean {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return value === 1;
  if (typeof value === 'string') {
    const s = value.trim().toLowerCase();
    return s === 'true' || s === 'yes' || s === '1' || s === 'correct';
  }
  return false;
}

function coerceText(value: unknown, max: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, max);
}

function coerceTextOrNull(value: unknown, max: number): string | null {
  const text = coerceText(value, max);
  return text ? text : null;
}

// ---------------------------------------------------------------------------
// AI output — generated multiple-choice questions
// ---------------------------------------------------------------------------

export const AIAnswerOptionSchema = z
  .object({
    text: z.unknown(),
    isCorrect: z.unknown().optional(),
    rationale: z.unknown().optional(),
  })
  .transform((o) => ({
    text: coerceText(o.text, 600),
    isCorrect: coerceBool(o.isCorrect),
    rationale: coerceTextOrNull(o.rationale, 600),
  }));
export type AIAnswerOption = z.infer<typeof AIAnswerOptionSchema>;

export const AIQuestionSchema = z
  .object({
    text: z.unknown(),
    difficulty: z.unknown().optional(),
    explanation: z.unknown().optional(),
    relatedTopic: z.unknown().optional(),
    realWorldRelevance: z.unknown().optional(),
    options: z.array(AIAnswerOptionSchema).min(2).max(6),
  })
  .transform((q) => ({
    text: coerceText(q.text, 1000),
    difficulty: coerceDifficulty(q.difficulty),
    explanation: coerceText(q.explanation, 2000),
    relatedTopic: coerceTextOrNull(q.relatedTopic, 160),
    realWorldRelevance: coerceTextOrNull(q.realWorldRelevance, 1000),
    options: q.options,
  }));
export type AIQuestion = z.infer<typeof AIQuestionSchema>;

export const AIAssessmentSchema = z.object({
  questions: z.array(AIQuestionSchema).min(1).max(40),
});
export type AIAssessment = z.infer<typeof AIAssessmentSchema>;

// ---------------------------------------------------------------------------
// Request schemas
// ---------------------------------------------------------------------------

/** Generate (or regenerate) the assessment for a topic. */
export const GenerateAssessmentSchema = z.object({
  /** Desired number of questions (clamped server-side to 8–20). */
  questionCount: z.coerce.number().int().min(5).max(20).optional(),
  /** Force a fresh set of questions, replacing the current ones. */
  regenerate: z.coerce.boolean().optional(),
});
export type GenerateAssessmentInput = z.infer<typeof GenerateAssessmentSchema>;

const AnswerInputSchema = z.object({
  questionId: z.string().min(1),
  selectedOptionId: z.string().min(1).nullable(),
  markedForReview: z.boolean().optional(),
});

/** Autosave answers for an in-progress attempt (resume support). */
export const SaveAnswersSchema = z.object({
  answers: z.array(AnswerInputSchema).min(1).max(100),
});
export type SaveAnswersInput = z.infer<typeof SaveAnswersSchema>;

/** Submit an attempt for scoring. Answers are written atomically with the score. */
export const SubmitAttemptSchema = z.object({
  answers: z.array(AnswerInputSchema).min(1).max(100),
});
export type SubmitAttemptInput = z.infer<typeof SubmitAttemptSchema>;

// ---------------------------------------------------------------------------
// Response views — pre-submission (NEVER include correct answers)
// ---------------------------------------------------------------------------

export interface AnswerOptionView {
  id: string;
  label: string; // "A" | "B" | "C" | "D"
  text: string;
  order: number;
}

export interface QuestionView {
  id: string;
  text: string;
  difficulty: z.infer<typeof Difficulty>;
  relatedTopic: string | null;
  realWorldRelevance: string | null;
  order: number;
  options: AnswerOptionView[];
}

export interface AttemptAnswerView {
  questionId: string;
  selectedOptionId: string | null;
  markedForReview: boolean;
}

/** An in-progress (or just-started) attempt. Carries NO correctness data. */
export interface AttemptView {
  id: string;
  assessmentId: string;
  topicId: string;
  status: z.infer<typeof AttemptStatus>;
  attemptNumber: number;
  totalQuestions: number;
  startedAt: string;
  questions: QuestionView[];
  answers: AttemptAnswerView[];
}

// ---------------------------------------------------------------------------
// Response views — post-submission results (correct answers revealed)
// ---------------------------------------------------------------------------

export interface OptionResultView {
  id: string;
  label: string;
  text: string;
  order: number;
  isCorrect: boolean;
  rationale: string | null;
}

export interface QuestionResultView {
  id: string;
  text: string;
  difficulty: z.infer<typeof Difficulty>;
  relatedTopic: string | null;
  realWorldRelevance: string | null;
  order: number;
  explanation: string;
  options: OptionResultView[];
  selectedOptionId: string | null;
  correct: boolean;
}

export interface RevisionRecommendationView {
  id: string;
  reason: string;
  content: string | null;
  resolved: boolean;
}

export interface AttemptResultView {
  id: string;
  assessmentId: string;
  topicId: string;
  status: z.infer<typeof AttemptStatus>;
  attemptNumber: number;
  totalQuestions: number;
  correctCount: number;
  score: number; // 0–100
  passed: boolean;
  passThreshold: number;
  /** Core-concept safeguard: HARD questions treated as non-negotiable fundamentals. */
  coreTotal: number;
  coreCorrect: number;
  coreConceptsOk: boolean;
  startedAt: string;
  submittedAt: string | null;
  questions: QuestionResultView[];
  recommendations: RevisionRecommendationView[];
}

// ---------------------------------------------------------------------------
// Response views — assessment overview + history
// ---------------------------------------------------------------------------

export interface AttemptSummaryView {
  id: string;
  attemptNumber: number;
  status: z.infer<typeof AttemptStatus>;
  score: number | null;
  correctCount: number | null;
  totalQuestions: number;
  passed: boolean | null;
  startedAt: string;
  submittedAt: string | null;
}

export interface AssessmentView {
  id: string;
  topicId: string;
  topicName: string;
  skillName: string;
  title: string | null;
  questionCount: number; // configured target
  questionTotal: number; // actual number of questions
  passThreshold: number;
  bestScore: number | null;
  passed: boolean;
  /** An unfinished attempt the user can resume, if any. */
  activeAttemptId: string | null;
  attempts: AttemptSummaryView[];
}

/** One row of the assessments hub (`/assessments`). */
export interface AssessmentListItemView {
  topicId: string;
  topicName: string;
  skillName: string;
  jobDescriptionId: string;
  jobTitle: string | null;
  /** The user's learning status for the topic (drives the status badge). */
  status: z.infer<typeof TopicStatus>;
  /** Topic order within its roadmap, for stable sorting inside a role. */
  order: number;
  hasAssessment: boolean;
  questionTotal: number;
  attemptCount: number;
  bestScore: number | null;
  passed: boolean;
  lastAttemptAt: string | null;
}

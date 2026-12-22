import { randomUUID } from 'node:crypto';
import {
  AIAssessmentSchema,
  PASS_THRESHOLD,
  type GenerateAssessmentInput,
  type SaveAnswersInput,
  type SubmitAttemptInput,
  type AssessmentView,
  type AttemptView,
  type AttemptResultView,
  type AttemptAnswerView,
  type AssessmentListItemView,
} from '@rivaro/shared';
import { prisma } from '../../lib/prisma.js';
import { ApiError } from '../../lib/errors.js';
import { logger } from '../../lib/logger.js';
import { getAIProvider } from '../../lib/ai/index.js';
import { QUESTION_SYSTEM, buildQuestionPrompt } from './assessment.prompts.js';
import { validateQuestions } from './assessment.validate.js';
import { scoreAttempt, type ScoreQuestion } from './assessment.scoring.js';
import {
  ASSESSMENT_INCLUDE,
  ATTEMPT_INCLUDE,
  toAssessmentView,
  toAttemptView,
  toAttemptResultView,
  type AttemptWithRelations,
} from './assessment.serialize.js';

const MIN_VALID_QUESTIONS = 5;
const MAX_QUESTIONS = 20;
const DEFAULT_QUESTION_COUNT = 12;
const OPTION_LABELS = ['A', 'B', 'C', 'D', 'E', 'F'];

/** Fisher–Yates shuffle (used to randomise option order so the correct answer
 *  isn't positionally predictable, and to rotate questions between attempts). */
function shuffle<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const a = copy[i] as T;
    const b = copy[j] as T;
    copy[i] = b;
    copy[j] = a;
  }
  return copy;
}

function toStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((v): v is string => typeof v === 'string');
}

// ---------------------------------------------------------------------------
// Ownership-scoped loaders
// ---------------------------------------------------------------------------

/** Loads a topic (scoped to its owner) with everything needed to build questions. */
async function loadOwnedTopic(ownerId: string, topicId: string) {
  const topic = await prisma.topic.findFirst({
    where: { id: topicId, skill: { analysis: { jobDescription: { ownerId } } } },
    select: {
      id: true,
      name: true,
      overview: true,
      learningObjectives: true,
      subtopics: { orderBy: { order: 'asc' }, select: { name: true } },
      skill: {
        select: {
          name: true,
          analysis: { select: { jobTitle: true, jobDescriptionId: true } },
        },
      },
    },
  });
  if (!topic) throw ApiError.notFound('Topic not found');
  return topic;
}

/** Loads an attempt scoped to its owner, with its questions, options and answers. */
async function loadOwnedAttempt(
  ownerId: string,
  attemptId: string,
): Promise<AttemptWithRelations> {
  const attempt = await prisma.assessmentAttempt.findFirst({
    where: { id: attemptId, ownerId },
    include: ATTEMPT_INCLUDE,
  });
  if (!attempt) throw ApiError.notFound('Attempt not found');
  return attempt;
}

// ---------------------------------------------------------------------------
// Read
// ---------------------------------------------------------------------------

/** Returns the assessment overview for a topic, or null if none generated yet. */
export async function getAssessment(
  ownerId: string,
  topicId: string,
): Promise<AssessmentView | null> {
  // Verify the topic belongs to the user (404 rather than leak existence).
  await loadOwnedTopic(ownerId, topicId);
  const assessment = await prisma.assessment.findFirst({
    where: { topicId, ownerId },
    include: ASSESSMENT_INCLUDE,
  });
  return assessment ? toAssessmentView(assessment) : null;
}

async function getAssessmentOrThrow(ownerId: string, topicId: string): Promise<AssessmentView> {
  const view = await getAssessment(ownerId, topicId);
  if (!view) throw ApiError.notFound('No assessment yet for this topic.');
  return view;
}

// ---------------------------------------------------------------------------
// Generate
// ---------------------------------------------------------------------------

/**
 * Generates (or regenerates) the MCQ assessment for a topic via the AI provider.
 * Generated questions are validated and de-duplicated (exactly one correct
 * answer each); if too few survive we throw rather than ship a broken quiz — we
 * never fabricate questions. Idempotent unless `regenerate`: an existing
 * assessment with questions is returned as-is without spending an AI call.
 *
 * Regenerating replaces the questions (a fresh set — "question rotation") and,
 * because old attempts reference the old questions, clears prior attempts.
 */
export async function generateAssessment(
  ownerId: string,
  topicId: string,
  input: GenerateAssessmentInput,
): Promise<AssessmentView> {
  const topic = await loadOwnedTopic(ownerId, topicId);
  const existing = await prisma.assessment.findFirst({
    where: { topicId, ownerId },
    select: { id: true, _count: { select: { questions: true } } },
  });

  if (existing && !input.regenerate && existing._count.questions > 0) {
    return getAssessmentOrThrow(ownerId, topicId);
  }

  const count = Math.min(
    MAX_QUESTIONS,
    Math.max(MIN_VALID_QUESTIONS, input.questionCount ?? DEFAULT_QUESTION_COUNT),
  );

  const provider = getAIProvider();
  const { data, model } = await provider.generateJSON({
    system: QUESTION_SYSTEM,
    prompt: buildQuestionPrompt({
      topicName: topic.name,
      overview: topic.overview,
      skillName: topic.skill.name,
      jobTitle: topic.skill.analysis.jobTitle,
      objectives: toStringArray(topic.learningObjectives),
      subtopics: topic.subtopics.map((s) => s.name),
      questionCount: count,
    }),
    schema: AIAssessmentSchema,
    temperature: 0.4,
  });

  const drafts = validateQuestions(data.questions).slice(0, MAX_QUESTIONS);
  if (drafts.length < MIN_VALID_QUESTIONS) {
    throw ApiError.upstream(
      'The model did not return enough valid questions. Please try again.',
    );
  }

  // Build question + option rows with explicit ids so the whole quiz is written
  // with two bulk inserts (avoids the interactive-transaction timeout). Option
  // order is shuffled so the correct answer isn't positionally predictable.
  const assessmentId = existing?.id ?? randomUUID();
  const questionRows: Array<{
    id: string;
    assessmentId: string;
    text: string;
    difficulty: 'EASY' | 'MEDIUM' | 'HARD';
    relatedTopic: string | null;
    realWorldRelevance: string | null;
    explanation: string;
    order: number;
  }> = [];
  const optionRows: Array<{
    id: string;
    questionId: string;
    label: string;
    text: string;
    isCorrect: boolean;
    rationale: string | null;
    order: number;
  }> = [];

  drafts.forEach((d, qi) => {
    const questionId = randomUUID();
    questionRows.push({
      id: questionId,
      assessmentId,
      text: d.text,
      difficulty: d.difficulty,
      relatedTopic: d.relatedTopic,
      realWorldRelevance: d.realWorldRelevance,
      explanation: d.explanation,
      order: qi,
    });
    shuffle(d.options).forEach((o, oi) => {
      optionRows.push({
        id: randomUUID(),
        questionId,
        label: OPTION_LABELS[oi] ?? String(oi + 1),
        text: o.text,
        isCorrect: o.isCorrect,
        rationale: o.rationale,
        order: oi,
      });
    });
  });

  await prisma.$transaction(
    async (tx) => {
      if (existing) {
        // Replacing questions cascades their options + any saved answers; drop
        // prior attempts too, since they reference the now-removed questions.
        await tx.question.deleteMany({ where: { assessmentId } });
        await tx.assessmentAttempt.deleteMany({ where: { assessmentId } });
        await tx.assessment.update({
          where: { id: assessmentId },
          data: {
            title: `${topic.name} assessment`,
            questionCount: count,
            passThreshold: PASS_THRESHOLD,
            model,
          },
        });
      } else {
        await tx.assessment.create({
          data: {
            id: assessmentId,
            ownerId,
            topicId,
            title: `${topic.name} assessment`,
            questionCount: count,
            passThreshold: PASS_THRESHOLD,
            model,
          },
        });
      }
      await tx.question.createMany({ data: questionRows });
      await tx.answerOption.createMany({ data: optionRows });
    },
    { timeout: 20_000 },
  );

  logger.info({ topicId, questions: questionRows.length, model }, 'Generated assessment');
  return getAssessmentOrThrow(ownerId, topicId);
}

// ---------------------------------------------------------------------------
// Attempts
// ---------------------------------------------------------------------------

/**
 * Starts a new attempt, or resumes the user's existing in-progress one so an
 * interrupted quiz can be picked up where it was left. Requires that the
 * assessment has been generated and has questions.
 */
export async function startOrResumeAttempt(
  ownerId: string,
  topicId: string,
): Promise<AttemptView> {
  await loadOwnedTopic(ownerId, topicId);
  const assessment = await prisma.assessment.findFirst({
    where: { topicId, ownerId },
    select: { id: true, _count: { select: { questions: true } } },
  });
  if (!assessment) throw ApiError.badRequest('Generate the assessment before starting it.');
  const questionCount = assessment._count.questions;
  if (questionCount === 0) {
    throw ApiError.badRequest('This assessment has no questions yet. Regenerate it.');
  }

  const active = await prisma.assessmentAttempt.findFirst({
    where: { assessmentId: assessment.id, ownerId, status: 'IN_PROGRESS' },
    select: { id: true },
  });

  const attemptId =
    active?.id ??
    (
      await prisma.assessmentAttempt.create({
        data: {
          assessmentId: assessment.id,
          ownerId,
          attemptNumber:
            (await prisma.assessmentAttempt.count({
              where: { assessmentId: assessment.id, ownerId },
            })) + 1,
          totalQuestions: questionCount,
          status: 'IN_PROGRESS',
        },
        select: { id: true },
      })
    ).id;

  return toAttemptView(await loadOwnedAttempt(ownerId, attemptId));
}

/**
 * Returns an attempt. An in-progress attempt comes back as an `AttemptView`
 * (no correct answers). A submitted one comes back as a full `AttemptResultView`.
 */
export async function getAttemptPayload(
  ownerId: string,
  attemptId: string,
): Promise<{ attempt: AttemptView } | { result: AttemptResultView }> {
  const attempt = await loadOwnedAttempt(ownerId, attemptId);
  if (attempt.status === 'SUBMITTED') return { result: toAttemptResultView(attempt) };
  return { attempt: toAttemptView(attempt) };
}

/** Maps request answers to a sanitised set: only known questions, and only
 *  option ids that actually belong to that question (null otherwise). */
function cleanAnswers(
  attempt: AttemptWithRelations,
  answers: AttemptAnswerView[],
): Array<{ questionId: string; selectedOptionId: string | null; markedForReview: boolean }> {
  const optionsByQuestion = new Map(
    attempt.assessment.questions.map((q) => [q.id, new Set(q.options.map((o) => o.id))]),
  );
  return answers
    .filter((a) => optionsByQuestion.has(a.questionId))
    .map((a) => {
      const valid =
        a.selectedOptionId !== null &&
        optionsByQuestion.get(a.questionId)?.has(a.selectedOptionId) === true;
      return {
        questionId: a.questionId,
        selectedOptionId: valid ? a.selectedOptionId : null,
        markedForReview: a.markedForReview,
      };
    });
}

/**
 * Autosaves progress for an in-progress attempt (resume support). Replaces the
 * attempt's saved answers with the provided set; no grading happens here, so
 * `isCorrect` stays null and no correct answers are touched.
 */
export async function saveAnswers(
  ownerId: string,
  attemptId: string,
  input: SaveAnswersInput,
): Promise<AttemptView> {
  const attempt = await loadOwnedAttempt(ownerId, attemptId);
  if (attempt.status !== 'IN_PROGRESS') {
    throw ApiError.badRequest('This attempt has already been submitted.');
  }

  const cleaned = cleanAnswers(
    attempt,
    input.answers.map((a) => ({ ...a, markedForReview: a.markedForReview ?? false })),
  );

  await prisma.$transaction(
    async (tx) => {
      await tx.userAnswer.deleteMany({ where: { attemptId } });
      if (cleaned.length > 0) {
        await tx.userAnswer.createMany({
          data: cleaned.map((a) => ({
            id: randomUUID(),
            attemptId,
            questionId: a.questionId,
            selectedOptionId: a.selectedOptionId,
            markedForReview: a.markedForReview,
          })),
        });
      }
    },
    { timeout: 20_000 },
  );

  return toAttemptView(await loadOwnedAttempt(ownerId, attemptId));
}

/**
 * Submits an attempt for scoring — the single server-authoritative scoring path.
 * Everything is atomic: the final answers are written (graded against the
 * server-held correct option), the score / pass-fail (incl. the core-concept
 * safeguard) are computed and saved, targeted revision recommendations are
 * created for every missed question, and the topic's status is updated
 * (COMPLETED on a pass, NEEDS_REVISION otherwise).
 */
export async function submitAttempt(
  ownerId: string,
  attemptId: string,
  input: SubmitAttemptInput,
): Promise<AttemptResultView> {
  const attempt = await loadOwnedAttempt(ownerId, attemptId);
  if (attempt.status !== 'IN_PROGRESS') {
    throw ApiError.badRequest('This attempt has already been submitted.');
  }

  const questions = attempt.assessment.questions;
  const cleaned = cleanAnswers(
    attempt,
    input.answers.map((a) => ({ ...a, markedForReview: a.markedForReview ?? false })),
  );
  const selectionByQuestion = new Map(cleaned.map((a) => [a.questionId, a]));

  const scoreQuestions: ScoreQuestion[] = questions.map((q) => ({
    id: q.id,
    difficulty: q.difficulty,
    correctOptionId: q.options.find((o) => o.isCorrect)?.id ?? '',
  }));
  const result = scoreAttempt(
    scoreQuestions,
    questions.map((q) => ({
      questionId: q.id,
      selectedOptionId: selectionByQuestion.get(q.id)?.selectedOptionId ?? null,
    })),
    { passThreshold: attempt.assessment.passThreshold },
  );
  const outcomeByQuestion = new Map(result.outcomes.map((o) => [o.questionId, o]));

  const topicId = attempt.assessment.topicId;
  const now = new Date();
  const missed = questions.filter((q) => outcomeByQuestion.get(q.id)?.correct !== true);

  await prisma.$transaction(
    async (tx) => {
      // Write a graded answer for EVERY question (unanswered → selectedOptionId null).
      await tx.userAnswer.deleteMany({ where: { attemptId } });
      await tx.userAnswer.createMany({
        data: questions.map((q) => {
          const a = selectionByQuestion.get(q.id);
          return {
            id: randomUUID(),
            attemptId,
            questionId: q.id,
            selectedOptionId: a?.selectedOptionId ?? null,
            isCorrect: outcomeByQuestion.get(q.id)?.correct ?? false,
            markedForReview: a?.markedForReview ?? false,
          };
        }),
      });

      // Targeted revision: one recommendation per missed question.
      await tx.revisionRecommendation.deleteMany({ where: { attemptId } });
      if (missed.length > 0) {
        await tx.revisionRecommendation.createMany({
          data: missed.map((q) => ({
            id: randomUUID(),
            ownerId,
            attemptId,
            topicId,
            reason: `Review: ${q.relatedTopic ?? q.text.slice(0, 120)}`,
            content: q.explanation,
            resolved: false,
          })),
        });
      }

      await tx.assessmentAttempt.update({
        where: { id: attemptId },
        data: {
          status: 'SUBMITTED',
          correctCount: result.correctCount,
          score: result.score,
          passed: result.passed,
          submittedAt: now,
        },
      });

      // Passing the assessment is the proof that unlocks topic completion.
      await tx.topicProgress.upsert({
        where: { ownerId_topicId: { ownerId, topicId } },
        create: {
          ownerId,
          topicId,
          status: result.passed ? 'COMPLETED' : 'NEEDS_REVISION',
          completedAt: result.passed ? now : null,
        },
        update: {
          status: result.passed ? 'COMPLETED' : 'NEEDS_REVISION',
          completedAt: result.passed ? now : null,
        },
      });
    },
    { timeout: 20_000 },
  );

  logger.info(
    { attemptId, score: result.score, passed: result.passed },
    'Scored assessment attempt',
  );
  return toAttemptResultView(await loadOwnedAttempt(ownerId, attemptId));
}

// ---------------------------------------------------------------------------
// Assessments hub
// ---------------------------------------------------------------------------

/**
 * Lists the user's assessments as a mirror of their roadmap: every topic under a
 * role they're preparing for appears here (topics only exist once a roadmap has
 * been built), whether or not an assessment has been generated yet — so any
 * roadmap topic is assessable from the hub without manual per-topic setup. Each
 * row carries the topic's learning status plus assessment + attempt state.
 */
export async function listAssessments(ownerId: string): Promise<AssessmentListItemView[]> {
  const topics = await prisma.topic.findMany({
    where: { skill: { analysis: { jobDescription: { ownerId } } } },
    orderBy: { order: 'asc' },
    select: {
      id: true,
      name: true,
      order: true,
      skill: {
        select: {
          name: true,
          analysis: { select: { jobTitle: true, jobDescriptionId: true } },
        },
      },
      progress: { where: { ownerId }, select: { status: true } },
      assessments: {
        where: { ownerId },
        select: {
          questions: { select: { id: true } },
          attempts: {
            where: { ownerId },
            select: { status: true, score: true, passed: true, submittedAt: true, startedAt: true },
          },
        },
      },
    },
  });

  return topics.map((t) => {
    // A topic has at most one assessment per owner; fold its attempts together.
    const attempts = t.assessments.flatMap((a) => a.attempts);
    const questionTotal = t.assessments.reduce((n, a) => n + a.questions.length, 0);
    const submitted = attempts.filter((x) => x.status === 'SUBMITTED');
    const scores = submitted.map((x) => x.score).filter((s): s is number => s !== null);
    const lastAt = attempts.reduce<Date | null>((latest, x) => {
      const at = x.submittedAt ?? x.startedAt;
      return !latest || at > latest ? at : latest;
    }, null);
    return {
      topicId: t.id,
      topicName: t.name,
      skillName: t.skill.name,
      jobDescriptionId: t.skill.analysis.jobDescriptionId,
      jobTitle: t.skill.analysis.jobTitle,
      status: (t.progress[0]?.status ?? 'NOT_STARTED') as AssessmentListItemView['status'],
      order: t.order,
      hasAssessment: questionTotal > 0,
      questionTotal,
      attemptCount: attempts.length,
      bestScore: scores.length > 0 ? Math.max(...scores) : null,
      passed: submitted.some((x) => x.passed === true),
      lastAttemptAt: lastAt ? lastAt.toISOString() : null,
    };
  });
}

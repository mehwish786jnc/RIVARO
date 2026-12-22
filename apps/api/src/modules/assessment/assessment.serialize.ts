import type { Prisma } from '@prisma/client';
import type {
  AttemptStatus,
  Difficulty,
  QuestionView,
  AnswerOptionView,
  AttemptView,
  AttemptResultView,
  QuestionResultView,
  OptionResultView,
  AssessmentView,
  AttemptSummaryView,
} from '@rivaro/shared';
import { CORE_PASS_RATIO } from './assessment.scoring.js';

// --- Prisma includes (single source of truth for reads) -------------------

export const ATTEMPT_INCLUDE = {
  assessment: {
    select: {
      id: true,
      topicId: true,
      passThreshold: true,
      questions: {
        orderBy: { order: 'asc' },
        include: { options: { orderBy: { order: 'asc' } } },
      },
    },
  },
  answers: true,
  recommendations: { orderBy: { createdAt: 'asc' } },
} satisfies Prisma.AssessmentAttemptInclude;

export const ASSESSMENT_INCLUDE = {
  topic: { select: { id: true, name: true, skill: { select: { name: true } } } },
  questions: { select: { id: true } },
  attempts: { orderBy: { attemptNumber: 'asc' } },
} satisfies Prisma.AssessmentInclude;

export type AttemptWithRelations = Prisma.AssessmentAttemptGetPayload<{
  include: typeof ATTEMPT_INCLUDE;
}>;
export type AssessmentWithRelations = Prisma.AssessmentGetPayload<{
  include: typeof ASSESSMENT_INCLUDE;
}>;

type QuestionPayload = AttemptWithRelations['assessment']['questions'][number];
type OptionPayload = QuestionPayload['options'][number];

// --- Pre-submission views (NEVER expose correctness) -----------------------

/** Public option shape: id/label/text/order only — no isCorrect, no rationale. */
function toOptionView(o: OptionPayload): AnswerOptionView {
  return { id: o.id, label: o.label, text: o.text, order: o.order };
}

function toQuestionView(q: QuestionPayload): QuestionView {
  return {
    id: q.id,
    text: q.text,
    difficulty: q.difficulty as Difficulty,
    relatedTopic: q.relatedTopic,
    realWorldRelevance: q.realWorldRelevance,
    order: q.order,
    options: q.options.map(toOptionView),
  };
}

/**
 * Serializes an in-progress attempt for the quiz runner. This view deliberately
 * carries NO correct-answer data — not the `isCorrect` flag, option rationales,
 * or the question explanation — so the browser cannot reveal answers before
 * submission.
 */
export function toAttemptView(attempt: AttemptWithRelations): AttemptView {
  return {
    id: attempt.id,
    assessmentId: attempt.assessmentId,
    topicId: attempt.assessment.topicId,
    status: attempt.status as AttemptStatus,
    attemptNumber: attempt.attemptNumber,
    totalQuestions: attempt.totalQuestions,
    startedAt: attempt.startedAt.toISOString(),
    questions: attempt.assessment.questions.map(toQuestionView),
    answers: attempt.answers.map((a) => ({
      questionId: a.questionId,
      selectedOptionId: a.selectedOptionId,
      markedForReview: a.markedForReview,
    })),
  };
}

// --- Post-submission result view (correct answers revealed) ----------------

function toOptionResultView(o: OptionPayload): OptionResultView {
  return {
    id: o.id,
    label: o.label,
    text: o.text,
    order: o.order,
    isCorrect: o.isCorrect,
    rationale: o.rationale,
  };
}

/**
 * Serializes a SUBMITTED attempt with full results — correct answers,
 * explanations and per-question outcomes. Only ever called for a submitted
 * attempt; the route layer refuses results for an in-progress one.
 */
export function toAttemptResultView(attempt: AttemptWithRelations): AttemptResultView {
  const answerByQuestion = new Map(attempt.answers.map((a) => [a.questionId, a]));

  const questions: QuestionResultView[] = attempt.assessment.questions.map((q) => {
    const answer = answerByQuestion.get(q.id);
    return {
      id: q.id,
      text: q.text,
      difficulty: q.difficulty as Difficulty,
      relatedTopic: q.relatedTopic,
      realWorldRelevance: q.realWorldRelevance,
      order: q.order,
      explanation: q.explanation,
      options: q.options.map(toOptionResultView),
      selectedOptionId: answer?.selectedOptionId ?? null,
      correct: answer?.isCorrect ?? false,
    };
  });

  const coreQuestions = attempt.assessment.questions.filter((q) => q.difficulty === 'HARD');
  const coreTotal = coreQuestions.length;
  const coreCorrect = coreQuestions.filter(
    (q) => answerByQuestion.get(q.id)?.isCorrect === true,
  ).length;
  const coreConceptsOk = coreTotal === 0 || coreCorrect / coreTotal >= CORE_PASS_RATIO;

  return {
    id: attempt.id,
    assessmentId: attempt.assessmentId,
    topicId: attempt.assessment.topicId,
    status: attempt.status as AttemptStatus,
    attemptNumber: attempt.attemptNumber,
    totalQuestions: attempt.totalQuestions,
    correctCount: attempt.correctCount ?? 0,
    score: attempt.score ?? 0,
    passed: attempt.passed ?? false,
    passThreshold: attempt.assessment.passThreshold,
    coreTotal,
    coreCorrect,
    coreConceptsOk,
    startedAt: attempt.startedAt.toISOString(),
    submittedAt: attempt.submittedAt?.toISOString() ?? null,
    questions,
    recommendations: attempt.recommendations.map((r) => ({
      id: r.id,
      reason: r.reason,
      content: r.content,
      resolved: r.resolved,
    })),
  };
}

// --- Assessment overview + history -----------------------------------------

function toAttemptSummary(
  a: AssessmentWithRelations['attempts'][number],
): AttemptSummaryView {
  return {
    id: a.id,
    attemptNumber: a.attemptNumber,
    status: a.status as AttemptStatus,
    score: a.score,
    correctCount: a.correctCount,
    totalQuestions: a.totalQuestions,
    passed: a.passed,
    startedAt: a.startedAt.toISOString(),
    submittedAt: a.submittedAt?.toISOString() ?? null,
  };
}

export function toAssessmentView(assessment: AssessmentWithRelations): AssessmentView {
  const submitted = assessment.attempts.filter((a) => a.status === 'SUBMITTED');
  const scores = submitted.map((a) => a.score).filter((s): s is number => s !== null);
  const bestScore = scores.length > 0 ? Math.max(...scores) : null;
  const active = assessment.attempts.find((a) => a.status === 'IN_PROGRESS');

  return {
    id: assessment.id,
    topicId: assessment.topicId,
    topicName: assessment.topic.name,
    skillName: assessment.topic.skill.name,
    title: assessment.title,
    questionCount: assessment.questionCount,
    questionTotal: assessment.questions.length,
    passThreshold: assessment.passThreshold,
    bestScore,
    passed: submitted.some((a) => a.passed === true),
    activeAttemptId: active?.id ?? null,
    attempts: assessment.attempts.map(toAttemptSummary),
  };
}

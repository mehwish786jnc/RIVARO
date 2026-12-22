import type { Difficulty } from '@rivaro/shared';

/**
 * Pure, server-authoritative scoring for an assessment attempt. All pass/fail
 * logic lives here — the client never computes a score. Pure (no DB, no AI, no
 * clock) and unit-tested.
 *
 * Two gates decide a pass:
 *  1. Overall score ≥ the pass threshold (default 85%).
 *  2. Core-concept safeguard: HARD questions are treated as non-negotiable
 *     fundamentals. You must answer at least CORE_PASS_RATIO of them correctly,
 *     so a high score padded with easy questions cannot mask missing basics.
 *
 * Unanswered questions (selectedOptionId === null) count as incorrect.
 */

/** Fraction of HARD ("core") questions that must be correct to pass. */
export const CORE_PASS_RATIO = 0.67;

export interface ScoreQuestion {
  id: string;
  difficulty: Difficulty;
  correctOptionId: string;
}

export interface ScoreAnswer {
  questionId: string;
  selectedOptionId: string | null;
}

export interface QuestionOutcome {
  questionId: string;
  selectedOptionId: string | null;
  correctOptionId: string;
  correct: boolean;
}

export interface ScoreResult {
  total: number;
  correctCount: number;
  score: number; // 0–100, rounded
  coreTotal: number;
  coreCorrect: number;
  coreConceptsOk: boolean;
  passed: boolean;
  outcomes: QuestionOutcome[];
}

export function scoreAttempt(
  questions: ScoreQuestion[],
  answers: ScoreAnswer[],
  opts: { passThreshold: number },
): ScoreResult {
  const selectionByQuestion = new Map<string, string | null>();
  for (const a of answers) selectionByQuestion.set(a.questionId, a.selectedOptionId);

  const outcomes: QuestionOutcome[] = questions.map((q) => {
    const selectedOptionId = selectionByQuestion.get(q.id) ?? null;
    return {
      questionId: q.id,
      selectedOptionId,
      correctOptionId: q.correctOptionId,
      correct: selectedOptionId !== null && selectedOptionId === q.correctOptionId,
    };
  });

  const total = questions.length;
  const correctCount = outcomes.filter((o) => o.correct).length;
  const score = total === 0 ? 0 : Math.round((correctCount / total) * 100);

  const coreIds = new Set(questions.filter((q) => q.difficulty === 'HARD').map((q) => q.id));
  const coreTotal = coreIds.size;
  const coreCorrect = outcomes.filter((o) => coreIds.has(o.questionId) && o.correct).length;
  const coreConceptsOk = coreTotal === 0 || coreCorrect / coreTotal >= CORE_PASS_RATIO;

  const passed = score >= opts.passThreshold && coreConceptsOk;

  return { total, correctCount, score, coreTotal, coreCorrect, coreConceptsOk, passed, outcomes };
}

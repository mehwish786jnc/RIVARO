import type { AIQuestion } from '@rivaro/shared';
import type { Difficulty } from '@rivaro/shared';

/**
 * Pure question validation + de-duplication for generated assessments. The AI
 * proposes questions; this module decides which are TRUSTWORTHY enough to show.
 * It is pure (no DB, no AI, no clock) and unit-tested.
 *
 * Invariants enforced here — the correctness guarantees the engine relies on:
 *  - a question must have non-empty text and a non-empty explanation;
 *  - after dropping blank options, it must have 2–4 options;
 *  - EXACTLY ONE option may be marked correct (zero or several → untrustworthy,
 *    so the question is discarded rather than guessed at);
 *  - duplicate questions (by normalised text) are removed, keeping the first.
 *
 * Nothing is fabricated: a question that fails validation is dropped. If too
 * few survive, the caller treats it as an AI failure rather than shipping a
 * thin or broken quiz.
 */

export interface OptionDraft {
  text: string;
  isCorrect: boolean;
  rationale: string | null;
}

export interface QuestionDraft {
  text: string;
  difficulty: Difficulty;
  explanation: string;
  relatedTopic: string | null;
  realWorldRelevance: string | null;
  options: OptionDraft[];
}

const MAX_OPTIONS = 4;

const norm = (s: string): string => s.trim().toLowerCase().replace(/\s+/g, ' ');

/** Validates and de-duplicates generated questions into trustworthy drafts. */
export function validateQuestions(questions: AIQuestion[]): QuestionDraft[] {
  const drafts: QuestionDraft[] = [];
  const seen = new Set<string>();

  for (const q of questions) {
    const text = q.text.trim();
    const explanation = q.explanation.trim();
    if (!text || !explanation) continue;

    const key = norm(text);
    if (seen.has(key)) continue;

    // Drop blank options, then cap at MAX_OPTIONS while keeping the correct one.
    const options = q.options
      .map((o) => ({ text: o.text.trim(), isCorrect: o.isCorrect, rationale: o.rationale }))
      .filter((o) => o.text.length > 0);

    const correct = options.filter((o) => o.isCorrect);
    // Exactly one correct answer is non-negotiable.
    if (correct.length !== 1) continue;

    let kept = options;
    if (options.length > MAX_OPTIONS) {
      const incorrect = options.filter((o) => !o.isCorrect).slice(0, MAX_OPTIONS - 1);
      kept = [...correct, ...incorrect];
    }
    if (kept.length < 2) continue;

    seen.add(key);
    drafts.push({
      text,
      difficulty: q.difficulty,
      explanation,
      relatedTopic: q.relatedTopic,
      realWorldRelevance: q.realWorldRelevance,
      options: kept,
    });
  }

  return drafts;
}

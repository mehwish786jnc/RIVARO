import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { AIAssessmentSchema } from '@rivaro/shared';
import { validateQuestions } from '../src/modules/assessment/assessment.validate.js';
import {
  scoreAttempt,
  type ScoreQuestion,
} from '../src/modules/assessment/assessment.scoring.js';

const app = createApp();

// ---------------------------------------------------------------------------
// Route guards
// ---------------------------------------------------------------------------

describe('Phase 4 — assessment routes are protected', () => {
  const cases: Array<[string, () => request.Test]> = [
    ['GET /api/topics/:id/assessment', () => request(app).get('/api/topics/t1/assessment')],
    ['POST /api/topics/:id/assessment', () => request(app).post('/api/topics/t1/assessment').send({})],
    [
      'POST /api/topics/:id/assessment/attempts',
      () => request(app).post('/api/topics/t1/assessment/attempts').send({}),
    ],
    ['GET /api/attempts/:id', () => request(app).get('/api/attempts/a1')],
    [
      'PUT /api/attempts/:id/answers',
      () => request(app).put('/api/attempts/a1/answers').send({ answers: [] }),
    ],
    [
      'POST /api/attempts/:id/submit',
      () => request(app).post('/api/attempts/a1/submit').send({ answers: [] }),
    ],
    ['GET /api/assessments', () => request(app).get('/api/assessments')],
  ];

  for (const [name, call] of cases) {
    it(`${name} without a token is rejected (401)`, async () => {
      const res = await call();
      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });
  }
});

// ---------------------------------------------------------------------------
// Question validation + de-duplication
// ---------------------------------------------------------------------------

function parseQuestions(raw: unknown) {
  return AIAssessmentSchema.parse(raw).questions;
}

function opt(text: string, isCorrect = false) {
  return { text, isCorrect, rationale: 'because' };
}

describe('Phase 4 — validateQuestions enforces trust invariants', () => {
  it('keeps a well-formed question with exactly one correct option', () => {
    const questions = parseQuestions({
      questions: [
        {
          text: 'What does X do?',
          difficulty: 'MEDIUM',
          explanation: 'X does Y.',
          options: [opt('a'), opt('b', true), opt('c'), opt('d')],
        },
      ],
    });
    const drafts = validateQuestions(questions);
    expect(drafts).toHaveLength(1);
    expect(drafts[0]?.options.filter((o) => o.isCorrect)).toHaveLength(1);
  });

  it('drops questions without exactly one correct option', () => {
    const questions = parseQuestions({
      questions: [
        {
          text: 'No correct answer',
          explanation: 'e',
          options: [opt('a'), opt('b'), opt('c'), opt('d')],
        },
        {
          text: 'Two correct answers',
          explanation: 'e',
          options: [opt('a', true), opt('b', true), opt('c'), opt('d')],
        },
      ],
    });
    expect(validateQuestions(questions)).toHaveLength(0);
  });

  it('drops a question with no explanation', () => {
    const questions = parseQuestions({
      questions: [
        { text: 'No explanation', explanation: '   ', options: [opt('a', true), opt('b')] },
      ],
    });
    expect(validateQuestions(questions)).toHaveLength(0);
  });

  it('de-duplicates questions by normalised text', () => {
    const questions = parseQuestions({
      questions: [
        { text: 'Same  question?', explanation: 'e', options: [opt('a', true), opt('b')] },
        { text: 'same question?', explanation: 'e', options: [opt('c', true), opt('d')] },
      ],
    });
    expect(validateQuestions(questions)).toHaveLength(1);
  });

  it('caps options at four, always keeping the correct one', () => {
    const questions = parseQuestions({
      questions: [
        {
          text: 'Too many options',
          explanation: 'e',
          options: [opt('a'), opt('b'), opt('c'), opt('d'), opt('e'), opt('f', true)],
        },
      ],
    });
    const drafts = validateQuestions(questions);
    expect(drafts[0]?.options).toHaveLength(4);
    expect(drafts[0]?.options.some((o) => o.isCorrect && o.text === 'f')).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// Server-authoritative scoring + core-concept safeguard
// ---------------------------------------------------------------------------

function q(id: string, difficulty: ScoreQuestion['difficulty'] = 'MEDIUM'): ScoreQuestion {
  return { id, difficulty, correctOptionId: `${id}-correct` };
}

describe('Phase 4 — scoreAttempt (server-authoritative)', () => {
  it('computes score as a rounded percentage; unanswered counts wrong', () => {
    const questions = [q('q1'), q('q2'), q('q3'), q('q4')];
    const result = scoreAttempt(
      questions,
      [
        { questionId: 'q1', selectedOptionId: 'q1-correct' },
        { questionId: 'q2', selectedOptionId: 'q2-correct' },
        { questionId: 'q3', selectedOptionId: 'q3-wrong' },
        { questionId: 'q4', selectedOptionId: null },
      ],
      { passThreshold: 85 },
    );
    expect(result.correctCount).toBe(2);
    expect(result.score).toBe(50);
    expect(result.passed).toBe(false);
  });

  it('passes when the score meets the threshold and there are no core questions', () => {
    const questions = Array.from({ length: 10 }, (_, i) => q(`q${i}`, 'EASY'));
    const answers = questions.map((qq, i) => ({
      questionId: qq.id,
      selectedOptionId: i < 9 ? `${qq.id}-correct` : `${qq.id}-wrong`,
    }));
    const result = scoreAttempt(questions, answers, { passThreshold: 85 });
    expect(result.score).toBe(90);
    expect(result.coreConceptsOk).toBe(true);
    expect(result.passed).toBe(true);
  });

  it('core-concept safeguard fails a high score that misses the core (HARD) questions', () => {
    // 8 easy correct + 2 hard wrong → 80%... bump to pass threshold on the easy ones.
    const easy = Array.from({ length: 9 }, (_, i) => q(`e${i}`, 'EASY'));
    const hard = [q('h1', 'HARD'), q('h2', 'HARD'), q('h3', 'HARD')];
    const questions = [...easy, ...hard];
    const answers = [
      ...easy.map((qq) => ({ questionId: qq.id, selectedOptionId: `${qq.id}-correct` })),
      // Miss all three HARD questions.
      ...hard.map((qq) => ({ questionId: qq.id, selectedOptionId: `${qq.id}-wrong` })),
    ];
    const result = scoreAttempt(questions, answers, { passThreshold: 70 });
    expect(result.score).toBe(75); // 9/12
    expect(result.coreTotal).toBe(3);
    expect(result.coreCorrect).toBe(0);
    expect(result.coreConceptsOk).toBe(false);
    expect(result.passed).toBe(false); // safeguard overrides the passing score
  });
});

// ---------------------------------------------------------------------------
// AI output schema leniency
// ---------------------------------------------------------------------------

describe('Phase 4 — AI assessment schema is lenient but safe', () => {
  it('coerces messy question output (difficulty case, string booleans, trimming)', () => {
    const parsed = AIAssessmentSchema.parse({
      questions: [
        {
          text: '  Trim me  ',
          difficulty: 'hard',
          explanation: 'ok',
          options: [
            { text: 'yes', isCorrect: 'true' },
            { text: 'no', isCorrect: 0 },
          ],
        },
      ],
    });
    expect(parsed.questions[0]?.text).toBe('Trim me');
    expect(parsed.questions[0]?.difficulty).toBe('HARD');
    expect(parsed.questions[0]?.options[0]?.isCorrect).toBe(true);
    expect(parsed.questions[0]?.options[1]?.isCorrect).toBe(false);
  });

  it('rejects an assessment with no questions', () => {
    expect(AIAssessmentSchema.safeParse({ questions: [] }).success).toBe(false);
  });
});

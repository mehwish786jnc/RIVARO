import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { AIJDAnalysisSchema } from '@rivaro/shared';
import { normalizeWeights } from '../src/modules/jd/jd.weights.js';

const app = createApp();

describe('Phase 2 — JD routes are protected', () => {
  it('GET /api/jd without a token is rejected (401)', async () => {
    const res = await request(app).get('/api/jd');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('POST /api/jd without a token is rejected (401)', async () => {
    const res = await request(app).post('/api/jd').send({ rawText: 'hi' });
    expect(res.status).toBe(401);
  });
});

describe('Phase 2 — weight normalization', () => {
  const base = { priority: 'MEDIUM' as const, isExplicit: true, category: null };

  it('scales arbitrary weights to sum to exactly 100', () => {
    const out = normalizeWeights([
      { name: 'A', weight: 10, ...base },
      { name: 'B', weight: 20, ...base },
      { name: 'C', weight: 5, ...base },
    ]);
    const sum = out.reduce((s, k) => s + k.weight, 0);
    expect(Math.round(sum)).toBe(100);
  });

  it('orders skills by descending weight and assigns order', () => {
    const out = normalizeWeights([
      { name: 'small', weight: 1, ...base },
      { name: 'big', weight: 99, ...base },
    ]);
    expect(out[0]?.name).toBe('big');
    expect(out[0]?.order).toBe(0);
    expect(out[1]?.order).toBe(1);
  });

  it('distributes evenly when all weights are zero', () => {
    const out = normalizeWeights([
      { name: 'A', weight: 0, ...base },
      { name: 'B', weight: 0, ...base },
    ]);
    const sum = out.reduce((s, k) => s + k.weight, 0);
    expect(Math.round(sum)).toBe(100);
    expect(out).toHaveLength(2);
  });

  it('returns an empty array for no skills', () => {
    expect(normalizeWeights([])).toEqual([]);
  });
});

describe('Phase 2 — AI output schema is lenient but safe', () => {
  it('coerces messy model output into a trusted shape', () => {
    const parsed = AIJDAnalysisSchema.parse({
      jobTitle: '  Senior Engineer  ',
      summary: 'Builds things.',
      responsibilities: ['Ship', 42, '', 'Review'],
      skills: [
        { name: 'React', priority: 'critical', weight: '40', isExplicit: 'true' },
        { name: 'SQL', weight: 'oops' },
      ],
    });
    expect(parsed.jobTitle).toBe('Senior Engineer');
    expect(parsed.responsibilities).toEqual(['Ship', 'Review']);
    expect(parsed.skills[0]).toMatchObject({
      name: 'React',
      priority: 'CRITICAL',
      weight: 40,
      isExplicit: true,
    });
    expect(parsed.skills[1]).toMatchObject({ priority: 'MEDIUM', weight: 0 });
  });

  it('rejects output with no usable skills', () => {
    const res = AIJDAnalysisSchema.safeParse({ summary: 'x', skills: [] });
    expect(res.success).toBe(false);
  });
});

import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import {
  buildDashboard,
  type DashboardInputs,
  type TopicRow,
} from '../src/modules/dashboard/dashboard.aggregate.js';

const app = createApp();

// ---------------------------------------------------------------------------
// Route guard
// ---------------------------------------------------------------------------

describe('Phase 5 — dashboard route is protected', () => {
  it('GET /api/dashboard without a token is rejected (401)', async () => {
    const res = await request(app).get('/api/dashboard');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });
});

// ---------------------------------------------------------------------------
// Pure aggregation
// ---------------------------------------------------------------------------

function topic(id: string, skillId: string, over: Partial<TopicRow> = {}): TopicRow {
  return {
    id,
    name: `Topic ${id}`,
    skillId,
    skillName: `Skill ${skillId}`,
    priority: 'MEDIUM',
    jobTitle: 'SDE',
    jobDescriptionId: 'jd1',
    ...over,
  };
}

function base(over: Partial<DashboardInputs> = {}): DashboardInputs {
  return {
    jobDescriptionCount: 0,
    approvedRoleCount: 0,
    topics: [],
    progress: [],
    roadmaps: [],
    attempts: [],
    recommendations: [],
    now: new Date('2027-01-01T12:00:00Z'),
    ...over,
  };
}

describe('Phase 5 — buildDashboard aggregates server-sourced progress', () => {
  it('returns an all-zero overview for a brand-new user', () => {
    const view = buildDashboard(base());
    expect(view.overview.totalTopics).toBe(0);
    expect(view.overview.completionPct).toBe(0);
    expect(view.overview.readinessPct).toBe(0);
    expect(view.assessmentStats.averageScore).toBeNull();
    expect(view.skills).toEqual([]);
  });

  it('counts topic statuses and computes completion %', () => {
    const view = buildDashboard(
      base({
        topics: [topic('t1', 's1'), topic('t2', 's1'), topic('t3', 's1'), topic('t4', 's1')],
        progress: [
          { topicId: 't1', status: 'COMPLETED' },
          { topicId: 't2', status: 'IN_PROGRESS' },
          { topicId: 't3', status: 'NEEDS_REVISION' },
          // t4 has no row → NOT_STARTED
        ],
      }),
    );
    expect(view.overview.totalTopics).toBe(4);
    expect(view.overview.completed).toBe(1);
    expect(view.overview.inProgress).toBe(1);
    expect(view.overview.needsRevision).toBe(1);
    expect(view.overview.notStarted).toBe(1);
    expect(view.overview.completionPct).toBe(25);
  });

  it('readiness equals completion when there are no attempts', () => {
    const view = buildDashboard(
      base({
        topics: [topic('t1', 's1'), topic('t2', 's1')],
        progress: [{ topicId: 't1', status: 'COMPLETED' }],
      }),
    );
    expect(view.overview.completionPct).toBe(50);
    expect(view.overview.readinessPct).toBe(50);
  });

  it('readiness blends completion (0.65) with assessment average (0.35)', () => {
    const view = buildDashboard(
      base({
        topics: [topic('t1', 's1'), topic('t2', 's1')],
        progress: [{ topicId: 't1', status: 'COMPLETED' }], // completionPct 50
        attempts: [
          {
            attemptId: 'a1',
            topicId: 't1',
            topicName: 'Topic t1',
            attemptNumber: 1,
            score: 90,
            passed: true,
            submittedAt: new Date('2026-12-30T00:00:00Z'),
          },
        ],
      }),
    );
    // round(0.65*50 + 0.35*90) = round(32.5 + 31.5) = 64
    expect(view.overview.readinessPct).toBe(64);
  });

  it('groups per-skill completion and sorts lowest-completion first', () => {
    const view = buildDashboard(
      base({
        topics: [
          topic('t1', 's1'),
          topic('t2', 's1'), // s1: 1/2 = 50%
          topic('t3', 's2'), // s2: 0/1 = 0%
        ],
        progress: [{ topicId: 't1', status: 'COMPLETED' }],
      }),
    );
    expect(view.skills).toHaveLength(2);
    expect(view.skills[0]?.skillId).toBe('s2');
    expect(view.skills[0]?.completionPct).toBe(0);
    expect(view.skills[1]?.skillId).toBe('s1');
    expect(view.skills[1]?.completionPct).toBe(50);
  });

  it('computes assessment stats and orders history oldest → newest', () => {
    const view = buildDashboard(
      base({
        attempts: [
          {
            attemptId: 'a2',
            topicId: 't1',
            topicName: 'Topic t1',
            attemptNumber: 2,
            score: 92,
            passed: true,
            submittedAt: new Date('2026-12-31T00:00:00Z'),
          },
          {
            attemptId: 'a1',
            topicId: 't1',
            topicName: 'Topic t1',
            attemptNumber: 1,
            score: 60,
            passed: false,
            submittedAt: new Date('2026-12-20T00:00:00Z'),
          },
        ],
      }),
    );
    expect(view.assessmentStats.totalAttempts).toBe(2);
    expect(view.assessmentStats.passed).toBe(1);
    expect(view.assessmentStats.passRate).toBe(50);
    expect(view.assessmentStats.averageScore).toBe(76); // (92+60)/2
    expect(view.assessmentStats.bestScore).toBe(92);
    expect(view.assessmentHistory.map((h) => h.attemptId)).toEqual(['a1', 'a2']);
  });

  it('summarises roadmaps with days-remaining and resolves recommendation topic names', () => {
    const view = buildDashboard(
      base({
        topics: [topic('t1', 's1'), topic('t2', 's1')],
        progress: [{ topicId: 't1', status: 'COMPLETED' }],
        roadmaps: [
          { jobDescriptionId: 'jd1', jobTitle: 'SDE', interviewDate: new Date('2027-01-11T00:00:00Z') },
        ],
        recommendations: [
          {
            id: 'r1',
            reason: 'Review closures',
            content: 'A closure captures its scope.',
            topicId: 't1',
            createdAt: new Date('2026-12-31T00:00:00Z'),
          },
          {
            id: 'r2',
            reason: 'Orphan rec',
            content: null,
            topicId: 'gone',
            createdAt: new Date('2026-12-31T00:00:00Z'),
          },
        ],
      }),
    );
    expect(view.roadmaps).toHaveLength(1);
    expect(view.roadmaps[0]?.daysRemaining).toBe(10);
    expect(view.roadmaps[0]?.completionPct).toBe(50);
    expect(view.recommendations[0]?.topicName).toBe('Topic t1');
    expect(view.recommendations[1]?.topicName).toBeNull(); // unknown topic id
  });
});

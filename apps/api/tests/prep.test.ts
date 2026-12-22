import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { AITopicPlanSchema, AILearningContentSchema } from '@rivaro/shared';
import {
  buildSchedule,
  countPrepDays,
  type SchedulableTopic,
} from '../src/modules/prep/prep.schedule.js';

const app = createApp();

function topic(partial: Partial<SchedulableTopic> & { id: string }): SchedulableTopic {
  return {
    priority: 'MEDIUM',
    estimatedMinutes: 45,
    order: 0,
    name: partial.id,
    skillName: 'Skill',
    status: 'NOT_STARTED',
    ...partial,
  };
}

const JAN_1 = new Date('2026-01-01T00:00:00');
const JAN_11 = new Date('2026-01-11T00:00:00');

describe('Phase 3 — prep routes are protected', () => {
  it('GET /api/jd/:id/plan without a token is rejected (401)', async () => {
    const res = await request(app).get('/api/jd/abc/plan');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('POST /api/jd/:id/plan without a token is rejected (401)', async () => {
    const res = await request(app).post('/api/jd/abc/plan').send({});
    expect(res.status).toBe(401);
  });

  it('GET /api/topics/:id without a token is rejected (401)', async () => {
    const res = await request(app).get('/api/topics/abc');
    expect(res.status).toBe(401);
  });

  it('PUT /api/topics/:id/progress without a token is rejected (401)', async () => {
    const res = await request(app).put('/api/topics/abc/progress').send({ status: 'COMPLETED' });
    expect(res.status).toBe(401);
  });
});

describe('Phase 3 — countPrepDays', () => {
  it('counts the days before the interview (exclusive)', () => {
    expect(countPrepDays(JAN_1, JAN_11)).toBe(10);
  });

  it('never returns fewer than 1 day, even for a past interview date', () => {
    expect(countPrepDays(JAN_11, JAN_1)).toBe(1);
    expect(countPrepDays(JAN_1, JAN_1)).toBe(1);
  });

  it('caps the horizon at 60 days', () => {
    expect(countPrepDays(JAN_1, new Date('2026-12-31T00:00:00'))).toBe(60);
  });
});

describe('Phase 3 — scheduler', () => {
  it('schedules every non-completed topic exactly once across the days', () => {
    const topics = Array.from({ length: 12 }, (_, i) => topic({ id: `t${i}` }));
    const schedule = buildSchedule(topics, {
      startDate: JAN_1,
      interviewDate: JAN_11,
      dailyHours: 3,
    });
    const scheduledIds = schedule.days.flatMap((d) => d.topicIds);
    expect(schedule.totalDays).toBe(10);
    expect(scheduledIds.sort()).toEqual(topics.map((t) => t.id).sort());
    // No topic appears twice.
    expect(new Set(scheduledIds).size).toBe(topics.length);
  });

  it('orders by priority so CRITICAL work lands first', () => {
    const topics = [
      topic({ id: 'low', priority: 'LOW', order: 0 }),
      topic({ id: 'crit', priority: 'CRITICAL', order: 1 }),
      topic({ id: 'med', priority: 'MEDIUM', order: 2 }),
    ];
    const schedule = buildSchedule(topics, {
      startDate: JAN_1,
      interviewDate: JAN_11,
      dailyHours: 2,
    });
    const flat = schedule.days.flatMap((d) => d.topicIds);
    expect(flat[0]).toBe('crit');
    expect(flat.indexOf('med')).toBeLessThan(flat.indexOf('low'));
  });

  it('excludes completed topics but keeps the day skeleton', () => {
    const topics = [
      topic({ id: 'done', status: 'COMPLETED' }),
      topic({ id: 'todo' }),
    ];
    const schedule = buildSchedule(topics, {
      startDate: JAN_1,
      interviewDate: JAN_11,
      dailyHours: 2,
    });
    const flat = schedule.days.flatMap((d) => d.topicIds);
    expect(flat).toContain('todo');
    expect(flat).not.toContain('done');
  });

  it('flags over-capacity when content exceeds available hours/day', () => {
    // 10 topics × 120min = 1200min over 2 days = 600min/day, but only 1h/day.
    const topics = Array.from({ length: 10 }, (_, i) =>
      topic({ id: `t${i}`, estimatedMinutes: 120 }),
    );
    const schedule = buildSchedule(topics, {
      startDate: JAN_1,
      interviewDate: new Date('2026-01-03T00:00:00'),
      dailyHours: 1,
    });
    expect(schedule.overCapacity).toBe(true);
  });

  it('emits an empty day skeleton when all topics are completed', () => {
    const topics = [topic({ id: 'a', status: 'COMPLETED' })];
    const schedule = buildSchedule(topics, {
      startDate: JAN_1,
      interviewDate: JAN_11,
      dailyHours: 2,
    });
    expect(schedule.days).toHaveLength(10);
    expect(schedule.days.every((d) => d.topicIds.length === 0)).toBe(true);
  });

  it('reserves up to 3 trailing buffer days with no topics', () => {
    const topics = Array.from({ length: 12 }, (_, i) => topic({ id: `t${i}` }));
    const schedule = buildSchedule(topics, {
      startDate: JAN_1,
      interviewDate: JAN_11, // 10 days
      dailyHours: 3,
    });
    const buffer = schedule.days.filter((d) => d.isBuffer);
    expect(buffer).toHaveLength(3);
    // Buffer days are the final days and carry no topics.
    expect(buffer.map((d) => d.dayNumber)).toEqual([8, 9, 10]);
    expect(buffer.every((d) => d.topicIds.length === 0)).toBe(true);
    // Every topic still lands on a study day.
    const studyIds = schedule.days.filter((d) => !d.isBuffer).flatMap((d) => d.topicIds);
    expect(studyIds.sort()).toEqual(topics.map((t) => t.id).sort());
  });

  it('caps buffer at half the plan so short timelines keep study days', () => {
    const topics = Array.from({ length: 4 }, (_, i) => topic({ id: `t${i}` }));
    // 4 days → floor(4/2) = 2 buffer, 2 study.
    const schedule = buildSchedule(topics, {
      startDate: JAN_1,
      interviewDate: new Date('2026-01-05T00:00:00'),
      dailyHours: 3,
    });
    expect(schedule.days.filter((d) => d.isBuffer)).toHaveLength(2);
    expect(schedule.days.filter((d) => !d.isBuffer)).toHaveLength(2);
    const studyIds = schedule.days.filter((d) => !d.isBuffer).flatMap((d) => d.topicIds);
    expect(studyIds).toHaveLength(4);
  });

  it('reserves no buffer when there is only a single day', () => {
    const topics = [topic({ id: 'a' })];
    const schedule = buildSchedule(topics, {
      startDate: JAN_1,
      interviewDate: new Date('2026-01-02T00:00:00'), // 1 day
      dailyHours: 2,
    });
    expect(schedule.days).toHaveLength(1);
    expect(schedule.days.every((d) => !d.isBuffer)).toBe(true);
    expect(schedule.days[0]?.topicIds).toEqual(['a']);
  });
});

describe('Phase 3 — AI output schemas are lenient but safe', () => {
  it('coerces messy topic output into a trusted shape', () => {
    const parsed = AITopicPlanSchema.parse({
      topics: [
        {
          skillName: '  React  ',
          name: 'Hooks',
          difficulty: 'hard',
          estimatedMinutes: '90',
          learningObjectives: ['Use useEffect', 42, ''],
          subtopics: ['useState', 'useMemo'],
        },
        { name: 'Bare topic' },
      ],
    });
    expect(parsed.topics[0]).toMatchObject({
      skillName: 'React',
      name: 'Hooks',
      difficulty: 'HARD',
      estimatedMinutes: 90,
    });
    expect(parsed.topics[0]?.learningObjectives).toEqual(['Use useEffect']);
    // Missing fields fall back to sane defaults.
    expect(parsed.topics[1]).toMatchObject({ difficulty: 'MEDIUM', estimatedMinutes: 45 });
  });

  it('clamps absurd estimated minutes into range', () => {
    const parsed = AITopicPlanSchema.parse({
      topics: [{ name: 'X', estimatedMinutes: 100000 }],
    });
    expect(parsed.topics[0]?.estimatedMinutes).toBe(180);
  });

  it('normalises learning-content section kinds', () => {
    const parsed = AILearningContentSchema.parse({
      sections: [
        { kind: 'OVERVIEW', content: 'what & why' },
        { kind: 'nonsense', content: 'still kept' },
      ],
    });
    expect(parsed.sections[0]?.kind).toBe('overview');
    expect(parsed.sections[1]?.kind).toBe('explanation');
  });

  it('rejects learning content with no sections', () => {
    const res = AILearningContentSchema.safeParse({ sections: [] });
    expect(res.success).toBe(false);
  });
});

import type { SkillPriority, TopicStatus } from '@rivaro/shared';

/**
 * Deterministic roadmap scheduler. The AI proposes *what* to learn (topics);
 * this module decides *when* — distributing topics across the available days
 * by priority, balancing load per day, and respecting the user's daily-hours
 * capacity. It is pure and fully unit-tested; no AI, no DB, no clock.
 *
 * Completed topics are never rescheduled, so regenerating a plan (on a date
 * change or a missed-day re-plan) never loses finished progress.
 */

export interface SchedulableTopic {
  id: string;
  priority: SkillPriority;
  estimatedMinutes: number;
  order: number;
  name: string;
  skillName: string;
  status: TopicStatus;
}

export interface ScheduledDay {
  dayNumber: number; // 1-based
  date: Date;
  topicIds: string[]; // in presentation order
  totalMinutes: number;
  focusSummary: string | null;
  /** A reserved review/rest/catch-up day — no new topics scheduled. */
  isBuffer: boolean;
}

export interface Schedule {
  totalDays: number;
  overCapacity: boolean;
  days: ScheduledDay[];
}

export interface ScheduleOptions {
  startDate: Date;
  interviewDate: Date;
  dailyHours: number;
}

const PRIORITY_RANK: Record<SkillPriority, number> = {
  CRITICAL: 0,
  HIGH: 1,
  MEDIUM: 2,
  LOW: 3,
};

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const MAX_PREP_DAYS = 60;

/** Days before the interview reserved for review/rest/catch-up — three is enough.
 *  Capped at half the plan so short timelines keep at least as many study days. */
const BUFFER_DAYS = 3;

/** Label shown on a reserved buffer day. */
export const BUFFER_FOCUS = 'Buffer — review, rest, or catch up';

/** Midnight (local) of the given date, as a new Date. */
export function startOfDay(d: Date): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

/**
 * Number of preparation days between `start` (inclusive) and `interview`
 * (exclusive): the days a candidate can actually study before the interview.
 * Always at least 1, capped at 60 so an absurd date range can't explode the plan.
 */
export function countPrepDays(start: Date, interview: Date): number {
  const s = startOfDay(start).getTime();
  const i = startOfDay(interview).getTime();
  const diff = Math.floor((i - s) / MS_PER_DAY);
  return Math.min(MAX_PREP_DAYS, Math.max(1, diff));
}

/** Short, human focus label for a day — its one or two dominant skills. */
function focusFor(topics: SchedulableTopic[]): string | null {
  if (topics.length === 0) return null;
  const seen: string[] = [];
  for (const t of topics) {
    const label = t.skillName || t.name;
    if (label && !seen.includes(label)) seen.push(label);
    if (seen.length === 2) break;
  }
  return seen.join(' · ') || null;
}

/**
 * Builds a schedule. The final days before the interview are reserved as
 * buffer days (review / rest / catch-up) — up to `BUFFER_DAYS`, capped so study
 * days still dominate — and topics are packed into the remaining study days.
 *
 * Topics already COMPLETED are excluded from placement. Remaining topics are
 * ordered by priority then their intrinsic order, then balanced across the
 * study days by both count and estimated minutes so no single day is lopsided.
 */
export function buildSchedule(
  topics: SchedulableTopic[],
  opts: ScheduleOptions,
): Schedule {
  const start = startOfDay(opts.startDate);
  const totalDays = countPrepDays(opts.startDate, opts.interviewDate);
  const capacityMin = Math.max(1, Math.round(opts.dailyHours * 60));

  // Reserve trailing buffer days, but never more than half the plan, so there
  // is always at least one study day and study days are never outnumbered.
  const bufferDays = Math.min(BUFFER_DAYS, Math.floor(totalDays / 2));
  const studyDays = totalDays - bufferDays;

  const dateFor = (dayNumber: number): Date =>
    new Date(start.getTime() + (dayNumber - 1) * MS_PER_DAY);

  const bufferDay = (dayNumber: number): ScheduledDay => ({
    dayNumber,
    date: dateFor(dayNumber),
    topicIds: [],
    totalMinutes: 0,
    focusSummary: BUFFER_FOCUS,
    isBuffer: true,
  });

  const schedulable = topics
    .filter((t) => t.status !== 'COMPLETED')
    .sort((a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] || a.order - b.order);

  // Empty schedule: still emit the full day skeleton (study + buffer) so the UI
  // has a timeline.
  if (schedulable.length === 0) {
    return {
      totalDays,
      overCapacity: false,
      days: Array.from({ length: totalDays }, (_, i) => {
        const dayNumber = i + 1;
        return dayNumber > studyDays
          ? bufferDay(dayNumber)
          : {
              dayNumber,
              date: dateFor(dayNumber),
              topicIds: [],
              totalMinutes: 0,
              focusSummary: null,
              isBuffer: false,
            };
      }),
    };
  }

  const totalMinutes = schedulable.reduce((sum, t) => sum + t.estimatedMinutes, 0);
  const targetCount = Math.ceil(schedulable.length / studyDays);
  const targetMinutes = Math.ceil(totalMinutes / studyDays);
  const overCapacity = totalMinutes / studyDays > capacityMin;

  // Greedy balanced packing across the STUDY days only: start a new day once the
  // current one hits either the per-day count target or the per-day minutes
  // target (whichever first), keeping at least one topic per day and never
  // exceeding studyDays.
  const buckets: SchedulableTopic[][] = [];
  let current: SchedulableTopic[] = [];
  let used = 0;

  for (const t of schedulable) {
    const dayFull =
      current.length > 0 &&
      (current.length >= targetCount || used + t.estimatedMinutes > targetMinutes);
    if (dayFull && buckets.length < studyDays - 1) {
      buckets.push(current);
      current = [];
      used = 0;
    }
    current.push(t);
    used += t.estimatedMinutes;
  }
  buckets.push(current);
  while (buckets.length < studyDays) buckets.push([]);

  const days: ScheduledDay[] = buckets.map((bucket, i) => ({
    dayNumber: i + 1,
    date: dateFor(i + 1),
    topicIds: bucket.map((t) => t.id),
    totalMinutes: bucket.reduce((sum, t) => sum + t.estimatedMinutes, 0),
    focusSummary: focusFor(bucket),
    isBuffer: false,
  }));

  // Append the reserved buffer days after the study days.
  for (let i = 0; i < bufferDays; i += 1) days.push(bufferDay(studyDays + i + 1));

  return { totalDays, overCapacity, days };
}

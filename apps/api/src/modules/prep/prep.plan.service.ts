import { randomUUID } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import type { GeneratePlanInput, UpdatePlanInput, PreparationPlanView } from '@rivaro/shared';
import { prisma } from '../../lib/prisma.js';
import { ApiError } from '../../lib/errors.js';
import { buildSchedule, startOfDay, type SchedulableTopic } from './prep.schedule.js';
import { PLAN_INCLUDE, toPlanView } from './prep.serialize.js';
import { loadApprovedAnalysis, ensureTopics, type ApprovedAnalysis } from './prep.topics.service.js';

const DEFAULT_DAILY_HOURS = 2;
const DEFAULT_HORIZON_DAYS = 14;

interface PlanDates {
  startDate: Date;
  interviewDate: Date;
  dailyHours: number;
}

/** Loads the topics for an analysis as schedulable units (with owner progress). */
async function loadSchedulableTopics(
  ownerId: string,
  skillIds: string[],
): Promise<SchedulableTopic[]> {
  const rows = await prisma.topic.findMany({
    where: { skillId: { in: skillIds } },
    include: {
      skill: { select: { name: true } },
      progress: { where: { ownerId }, select: { status: true } },
    },
  });
  return rows.map((t) => ({
    id: t.id,
    priority: t.priority,
    estimatedMinutes: t.estimatedMinutes,
    order: t.order,
    name: t.name,
    skillName: t.skill.name,
    status: t.progress[0]?.status ?? 'NOT_STARTED',
  }));
}

/** Rebuilds the plan's day/topic schedule, preserving the plan row and all
 *  topic progress. Days + day-topics are replaced atomically. */
async function applySchedule(
  ownerId: string,
  jdId: string,
  analysis: ApprovedAnalysis,
  dates: PlanDates,
): Promise<PreparationPlanView> {
  const topics = await loadSchedulableTopics(ownerId, analysis.skills.map((s) => s.id));
  const schedule = buildSchedule(topics, dates);

  await prisma.$transaction(
    async (tx) => {
      const plan = await tx.preparationPlan.upsert({
        where: { jobDescriptionId: jdId },
        create: {
          ownerId,
          jobDescriptionId: jdId,
          startDate: startOfDay(dates.startDate),
          interviewDate: dates.interviewDate,
          dailyHours: dates.dailyHours,
          totalDays: schedule.totalDays,
        },
        update: {
          startDate: startOfDay(dates.startDate),
          interviewDate: dates.interviewDate,
          dailyHours: dates.dailyHours,
          totalDays: schedule.totalDays,
        },
      });

      // Replacing days cascades their day-topics; topics + progress are untouched.
      await tx.preparationDay.deleteMany({ where: { planId: plan.id } });

      // Build day + day-topic rows with explicit ids so the whole schedule is
      // written with two bulk `createMany` calls. A per-day round-trip loop (up
      // to 60 days) could exceed the interactive-transaction timeout on a pooled
      // remote database.
      const dayRows: Prisma.PreparationDayCreateManyInput[] = [];
      const dayTopicRows: Prisma.DayTopicCreateManyInput[] = [];
      for (const day of schedule.days) {
        const dayId = randomUUID();
        dayRows.push({
          id: dayId,
          planId: plan.id,
          dayNumber: day.dayNumber,
          date: day.date,
          focusSummary: day.focusSummary,
          isBuffer: day.isBuffer,
        });
        day.topicIds.forEach((topicId, i) => dayTopicRows.push({ dayId, topicId, order: i }));
      }
      await tx.preparationDay.createMany({ data: dayRows });
      if (dayTopicRows.length > 0) await tx.dayTopic.createMany({ data: dayTopicRows });
    },
    { timeout: 20_000 },
  );

  return getPlanOrThrow(ownerId, jdId);
}

/** Returns the plan view, or null when none exists yet. */
export async function findPlan(
  ownerId: string,
  jdId: string,
): Promise<PreparationPlanView | null> {
  const plan = await prisma.preparationPlan.findFirst({
    where: { jobDescriptionId: jdId, ownerId },
    include: PLAN_INCLUDE,
  });
  return plan ? toPlanView(plan) : null;
}

export async function getPlanOrThrow(
  ownerId: string,
  jdId: string,
): Promise<PreparationPlanView> {
  const plan = await findPlan(ownerId, jdId);
  if (!plan) throw ApiError.notFound('No roadmap yet for this job description.');
  return plan;
}

/**
 * Generates (or regenerates) the roadmap for an approved job description:
 * ensures topics exist (generating them via AI if needed), then schedules them
 * across the available days. Dates/hours default from the job description.
 */
export async function generatePlan(
  ownerId: string,
  jdId: string,
  input: GeneratePlanInput,
): Promise<PreparationPlanView> {
  const analysis = await loadApprovedAnalysis(ownerId, jdId);
  await ensureTopics(analysis, { force: input.regenerateTopics });

  const jd = await prisma.jobDescription.findFirst({
    where: { id: jdId, ownerId },
    select: { interviewDate: true, dailyHours: true },
  });

  const today = startOfDay(new Date());
  const startDate = input.startDate ? startOfDay(input.startDate) : today;
  const dailyHours = input.dailyHours ?? jd?.dailyHours ?? DEFAULT_DAILY_HOURS;
  const interviewDate =
    input.interviewDate ??
    jd?.interviewDate ??
    new Date(today.getTime() + DEFAULT_HORIZON_DAYS * 24 * 60 * 60 * 1000);

  return applySchedule(ownerId, jdId, analysis, { startDate, interviewDate, dailyHours });
}

/**
 * Updates plan settings (dates / daily hours) and reschedules. Topics and all
 * completed progress are preserved — only the day layout changes.
 */
export async function updatePlan(
  ownerId: string,
  jdId: string,
  input: UpdatePlanInput,
): Promise<PreparationPlanView> {
  const analysis = await loadApprovedAnalysis(ownerId, jdId);
  const existing = await prisma.preparationPlan.findFirst({
    where: { jobDescriptionId: jdId, ownerId },
    select: { startDate: true, interviewDate: true, dailyHours: true },
  });
  if (!existing) throw ApiError.notFound('No roadmap yet for this job description.');

  return applySchedule(ownerId, jdId, analysis, {
    startDate: input.startDate ? startOfDay(input.startDate) : existing.startDate,
    interviewDate: input.interviewDate ?? existing.interviewDate,
    dailyHours: input.dailyHours ?? existing.dailyHours,
  });
}

/**
 * Missed-day re-plan: redistributes the remaining (not-yet-completed) topics
 * across the days from today to the interview. Completed topics keep their
 * progress and drop out of the new schedule.
 */
export async function replanFromToday(
  ownerId: string,
  jdId: string,
): Promise<PreparationPlanView> {
  const analysis = await loadApprovedAnalysis(ownerId, jdId);
  const existing = await prisma.preparationPlan.findFirst({
    where: { jobDescriptionId: jdId, ownerId },
    select: { interviewDate: true, dailyHours: true },
  });
  if (!existing) throw ApiError.notFound('No roadmap yet for this job description.');

  return applySchedule(ownerId, jdId, analysis, {
    startDate: startOfDay(new Date()),
    interviewDate: existing.interviewDate,
    dailyHours: existing.dailyHours,
  });
}

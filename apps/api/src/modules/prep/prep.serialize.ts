import type { Prisma } from '@prisma/client';
import type {
  SkillPriority,
  TopicStatus,
  Difficulty,
  TopicView,
  SubtopicView,
  LearningResourceView,
  PreparationPlanView,
  PreparationDayView,
  DayTopicView,
  PlanStatsView,
} from '@rivaro/shared';

// --- Prisma includes (single source of truth for reads) -------------------

export const TOPIC_INCLUDE = {
  skill: { select: { id: true, name: true } },
  subtopics: { orderBy: { order: 'asc' } },
  resources: { orderBy: { order: 'asc' } },
  progress: true,
} satisfies Prisma.TopicInclude;

export const PLAN_INCLUDE = {
  jobDescription: { select: { analysis: { select: { jobTitle: true } } } },
  days: {
    orderBy: { dayNumber: 'asc' },
    include: {
      dayTopics: {
        orderBy: { order: 'asc' },
        include: {
          topic: {
            include: {
              skill: { select: { name: true } },
              progress: true,
            },
          },
        },
      },
    },
  },
} satisfies Prisma.PreparationPlanInclude;

export type TopicWithRelations = Prisma.TopicGetPayload<{ include: typeof TOPIC_INCLUDE }>;
export type PlanWithRelations = Prisma.PreparationPlanGetPayload<{ include: typeof PLAN_INCLUDE }>;

type DayTopicPayload = PlanWithRelations['days'][number]['dayTopics'][number];

// --- Helpers ---------------------------------------------------------------

function statusOf(progress: Array<{ status: string }>): TopicStatus {
  return (progress[0]?.status as TopicStatus) ?? 'NOT_STARTED';
}

function toStringArray(value: Prisma.JsonValue | null | undefined): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((v): v is string => typeof v === 'string');
}

// --- Views -----------------------------------------------------------------

function toSubtopicView(s: TopicWithRelations['subtopics'][number]): SubtopicView {
  return { id: s.id, name: s.name, order: s.order };
}

function toResourceView(r: TopicWithRelations['resources'][number]): LearningResourceView {
  return { id: r.id, kind: r.kind, title: r.title, content: r.content, order: r.order };
}

/** Full topic view including subtopics and (optionally) generated content. */
export function toTopicView(
  topic: TopicWithRelations,
  opts: { withContent?: boolean } = {},
): TopicView {
  return {
    id: topic.id,
    skillId: topic.skill.id,
    skillName: topic.skill.name,
    name: topic.name,
    overview: topic.overview,
    priority: topic.priority as SkillPriority,
    difficulty: topic.difficulty as Difficulty,
    estimatedMinutes: topic.estimatedMinutes,
    learningObjectives: toStringArray(topic.learningObjectives),
    order: topic.order,
    status: statusOf(topic.progress),
    subtopics: topic.subtopics.map(toSubtopicView),
    hasContent: topic.resources.length > 0,
    ...(opts.withContent ? { resources: topic.resources.map(toResourceView) } : {}),
  };
}

function toDayTopicView(dt: DayTopicPayload): DayTopicView {
  return {
    topicId: dt.topic.id,
    name: dt.topic.name,
    skillName: dt.topic.skill.name,
    priority: dt.topic.priority as SkillPriority,
    difficulty: dt.topic.difficulty as Difficulty,
    estimatedMinutes: dt.topic.estimatedMinutes,
    status: statusOf(dt.topic.progress),
    order: dt.order,
  };
}

function computeStats(plan: PlanWithRelations): PlanStatsView {
  // A topic can appear on at most one day, so counting day-topics counts topics.
  const topics = plan.days.flatMap((d) => d.dayTopics.map((dt) => dt.topic));
  const totalTopics = topics.length;
  const completed = topics.filter((t) => statusOf(t.progress) === 'COMPLETED').length;
  const inProgress = topics.filter((t) => statusOf(t.progress) === 'IN_PROGRESS').length;
  const needsRevision = topics.filter((t) => statusOf(t.progress) === 'NEEDS_REVISION').length;
  const totalMinutes = topics.reduce((sum, t) => sum + t.estimatedMinutes, 0);
  const completionPct = totalTopics === 0 ? 0 : Math.round((completed / totalTopics) * 100);
  return { totalTopics, completed, inProgress, needsRevision, totalMinutes, completionPct };
}

export function toPlanView(plan: PlanWithRelations): PreparationPlanView {
  const capacityMin = Math.max(1, Math.round(plan.dailyHours * 60));
  const days: PreparationDayView[] = plan.days.map((d) => ({
    id: d.id,
    dayNumber: d.dayNumber,
    date: d.date.toISOString(),
    focusSummary: d.focusSummary,
    totalMinutes: d.dayTopics.reduce((sum, dt) => sum + dt.topic.estimatedMinutes, 0),
    isBuffer: d.isBuffer,
    topics: d.dayTopics.map(toDayTopicView),
  }));
  const busiest = days.reduce((max, d) => Math.max(max, d.totalMinutes), 0);

  return {
    id: plan.id,
    jobDescriptionId: plan.jobDescriptionId,
    jobTitle: plan.jobDescription.analysis?.jobTitle ?? null,
    startDate: plan.startDate.toISOString(),
    interviewDate: plan.interviewDate.toISOString(),
    dailyHours: plan.dailyHours,
    totalDays: plan.totalDays,
    overCapacity: busiest > capacityMin,
    stats: computeStats(plan),
    days,
  };
}

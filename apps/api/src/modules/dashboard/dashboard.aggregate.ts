import type {
  DashboardView,
  DashboardOverview,
  SkillProgressView,
  RoadmapSummaryView,
  AssessmentStatsView,
  AssessmentHistoryPointView,
  RecommendationView,
} from '@rivaro/shared';
import type { SkillPriority, TopicStatus } from '@rivaro/shared';

/**
 * Pure dashboard aggregation — no database, no I/O. Given the user's raw rows
 * it computes every dashboard metric deterministically, so the maths can be
 * unit-tested in isolation. The service layer loads the rows and calls this.
 *
 * Nothing here invents data: every count comes from a row the caller passed in.
 */

export interface TopicRow {
  id: string;
  name: string;
  skillId: string;
  skillName: string;
  priority: SkillPriority;
  jobTitle: string | null;
  jobDescriptionId: string;
}

export interface ProgressRow {
  topicId: string;
  status: TopicStatus;
}

export interface RoadmapRow {
  jobDescriptionId: string;
  jobTitle: string | null;
  interviewDate: Date | null;
}

export interface AttemptRow {
  attemptId: string;
  topicId: string;
  topicName: string;
  attemptNumber: number;
  score: number;
  passed: boolean;
  submittedAt: Date;
}

export interface RecommendationRow {
  id: string;
  reason: string;
  content: string | null;
  topicId: string | null;
  createdAt: Date;
}

export interface DashboardInputs {
  jobDescriptionCount: number;
  approvedRoleCount: number;
  topics: TopicRow[];
  progress: ProgressRow[];
  roadmaps: RoadmapRow[];
  attempts: AttemptRow[];
  recommendations: RecommendationRow[];
  now: Date;
}

/** Readiness weighting — completion is the anchor (a COMPLETED topic already
 *  required passing its assessment); assessment average nudges it so a lot of
 *  started-but-unproven work doesn't read as "ready". */
const COMPLETION_WEIGHT = 0.65;
const SCORE_WEIGHT = 0.35;

const pct = (part: number, whole: number): number =>
  whole <= 0 ? 0 : Math.round((part / whole) * 100);

const MS_PER_DAY = 86_400_000;

/** Status for a topic, defaulting to NOT_STARTED when no progress row exists. */
function statusMap(progress: ProgressRow[]): Map<string, TopicStatus> {
  return new Map(progress.map((p) => [p.topicId, p.status]));
}

function buildOverview(
  inputs: DashboardInputs,
  byTopic: Map<string, TopicStatus>,
  stats: AssessmentStatsView,
): DashboardOverview {
  const total = inputs.topics.length;
  let completed = 0;
  let inProgress = 0;
  let needsRevision = 0;
  for (const t of inputs.topics) {
    const s = byTopic.get(t.id) ?? 'NOT_STARTED';
    if (s === 'COMPLETED') completed += 1;
    else if (s === 'IN_PROGRESS') inProgress += 1;
    else if (s === 'NEEDS_REVISION') needsRevision += 1;
  }
  const notStarted = total - completed - inProgress - needsRevision;
  const completionPct = pct(completed, total);

  // Readiness: anchored on completion, nudged by assessment average when the
  // user has actually taken assessments.
  const readinessPct =
    stats.averageScore === null
      ? completionPct
      : Math.round(COMPLETION_WEIGHT * completionPct + SCORE_WEIGHT * stats.averageScore);

  return {
    jobDescriptions: inputs.jobDescriptionCount,
    approvedRoles: inputs.approvedRoleCount,
    totalTopics: total,
    completed,
    inProgress,
    needsRevision,
    notStarted,
    completionPct,
    readinessPct,
  };
}

function buildSkills(
  topics: TopicRow[],
  byTopic: Map<string, TopicStatus>,
): SkillProgressView[] {
  const bySkill = new Map<string, SkillProgressView>();
  for (const t of topics) {
    let row = bySkill.get(t.skillId);
    if (!row) {
      row = {
        skillId: t.skillId,
        name: t.skillName,
        priority: t.priority,
        jobTitle: t.jobTitle,
        totalTopics: 0,
        completed: 0,
        inProgress: 0,
        needsRevision: 0,
        completionPct: 0,
      };
      bySkill.set(t.skillId, row);
    }
    row.totalTopics += 1;
    const s = byTopic.get(t.id) ?? 'NOT_STARTED';
    if (s === 'COMPLETED') row.completed += 1;
    else if (s === 'IN_PROGRESS') row.inProgress += 1;
    else if (s === 'NEEDS_REVISION') row.needsRevision += 1;
  }
  const skills = [...bySkill.values()];
  for (const row of skills) row.completionPct = pct(row.completed, row.totalTopics);
  // Lowest completion first so the areas needing attention surface at the top.
  skills.sort((a, b) => a.completionPct - b.completionPct || b.totalTopics - a.totalTopics);
  return skills;
}

function buildRoadmaps(
  roadmaps: RoadmapRow[],
  topics: TopicRow[],
  byTopic: Map<string, TopicStatus>,
  now: Date,
): RoadmapSummaryView[] {
  const topicsByJd = new Map<string, TopicRow[]>();
  for (const t of topics) {
    const list = topicsByJd.get(t.jobDescriptionId) ?? [];
    list.push(t);
    topicsByJd.set(t.jobDescriptionId, list);
  }
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);

  return roadmaps.map((r) => {
    const list = topicsByJd.get(r.jobDescriptionId) ?? [];
    const completed = list.filter((t) => (byTopic.get(t.id) ?? 'NOT_STARTED') === 'COMPLETED').length;
    let daysRemaining: number | null = null;
    if (r.interviewDate) {
      const target = new Date(r.interviewDate);
      target.setHours(0, 0, 0, 0);
      daysRemaining = Math.round((target.getTime() - startOfToday.getTime()) / MS_PER_DAY);
    }
    return {
      jobDescriptionId: r.jobDescriptionId,
      jobTitle: r.jobTitle,
      interviewDate: r.interviewDate ? r.interviewDate.toISOString() : null,
      daysRemaining,
      totalTopics: list.length,
      completed,
      completionPct: pct(completed, list.length),
    };
  });
}

function buildAssessmentStats(attempts: AttemptRow[]): AssessmentStatsView {
  const total = attempts.length;
  if (total === 0) {
    return { totalAttempts: 0, passed: 0, passRate: 0, averageScore: null, bestScore: null };
  }
  const passed = attempts.filter((a) => a.passed).length;
  const scores = attempts.map((a) => a.score);
  const averageScore = Math.round(scores.reduce((sum, s) => sum + s, 0) / total);
  const bestScore = Math.max(...scores);
  return {
    totalAttempts: total,
    passed,
    passRate: pct(passed, total),
    averageScore,
    bestScore,
  };
}

function buildHistory(attempts: AttemptRow[]): AssessmentHistoryPointView[] {
  return [...attempts]
    .sort((a, b) => a.submittedAt.getTime() - b.submittedAt.getTime())
    .map((a) => ({
      attemptId: a.attemptId,
      topicId: a.topicId,
      topicName: a.topicName,
      attemptNumber: a.attemptNumber,
      score: a.score,
      passed: a.passed,
      submittedAt: a.submittedAt.toISOString(),
    }));
}

function buildRecommendations(
  recommendations: RecommendationRow[],
  topics: TopicRow[],
): RecommendationView[] {
  const nameByTopic = new Map(topics.map((t) => [t.id, t.name]));
  return recommendations.map((r) => ({
    id: r.id,
    reason: r.reason,
    content: r.content,
    topicId: r.topicId,
    topicName: r.topicId ? (nameByTopic.get(r.topicId) ?? null) : null,
    createdAt: r.createdAt.toISOString(),
  }));
}

/** Builds the complete dashboard view from raw per-user rows. */
export function buildDashboard(inputs: DashboardInputs): DashboardView {
  const byTopic = statusMap(inputs.progress);
  const assessmentStats = buildAssessmentStats(inputs.attempts);
  return {
    overview: buildOverview(inputs, byTopic, assessmentStats),
    skills: buildSkills(inputs.topics, byTopic),
    roadmaps: buildRoadmaps(inputs.roadmaps, inputs.topics, byTopic, inputs.now),
    assessmentStats,
    assessmentHistory: buildHistory(inputs.attempts),
    recommendations: buildRecommendations(inputs.recommendations, inputs.topics),
  };
}

import type { z } from 'zod';
import type { SkillPriority } from './enums.js';

/**
 * Dashboard + analytics response contracts shared by the API and web.
 *
 * The dashboard is strictly a read model: there are no request or AI-output
 * schemas here. Every number is aggregated server-side from the user's own
 * persisted data (job descriptions, topics, topic progress, assessment
 * attempts, revision recommendations) — the web client never computes a metric
 * and never invents one. The views below describe exactly what `GET /api/dashboard`
 * returns.
 */

/** Headline counts across every role the user is preparing for. */
export interface DashboardOverview {
  jobDescriptions: number;
  /** Roles whose skill map is approved (i.e. eligible for a roadmap). */
  approvedRoles: number;
  totalTopics: number;
  completed: number;
  inProgress: number;
  needsRevision: number;
  notStarted: number;
  /** Topics completed as a % of total topics (0–100, rounded). */
  completionPct: number;
  /**
   * Proof-based readiness (0–100). A topic only reaches COMPLETED by passing
   * its assessment, so completion already embeds proof; readiness blends topic
   * completion (weighted) with how the user is actually scoring on assessments,
   * so a lot of started-but-unproven work doesn't read as "ready".
   */
  readinessPct: number;
}

/** Per-skill completion, so the user can see which areas are lagging. */
export interface SkillProgressView {
  skillId: string;
  name: string;
  priority: z.infer<typeof SkillPriority>;
  jobTitle: string | null;
  totalTopics: number;
  completed: number;
  inProgress: number;
  needsRevision: number;
  completionPct: number;
}

/** A compact summary of each active roadmap. */
export interface RoadmapSummaryView {
  jobDescriptionId: string;
  jobTitle: string | null;
  interviewDate: string | null;
  /** Whole days from today to the interview (negative if past); null if no date. */
  daysRemaining: number | null;
  totalTopics: number;
  completed: number;
  completionPct: number;
}

/** One submitted attempt, for the score-over-time history. */
export interface AssessmentHistoryPointView {
  attemptId: string;
  topicId: string;
  topicName: string;
  attemptNumber: number;
  score: number;
  passed: boolean;
  submittedAt: string;
}

/** Aggregate assessment performance. */
export interface AssessmentStatsView {
  totalAttempts: number;
  passed: number;
  /** % of submitted attempts that passed (0–100, rounded). */
  passRate: number;
  /** Mean score across submitted attempts (0–100, rounded), or null if none. */
  averageScore: number | null;
  bestScore: number | null;
}

/** An open (unresolved) revision recommendation surfaced from a missed question. */
export interface RecommendationView {
  id: string;
  reason: string;
  content: string | null;
  topicId: string | null;
  topicName: string | null;
  createdAt: string;
}

/** The full dashboard payload returned by `GET /api/dashboard`. */
export interface DashboardView {
  overview: DashboardOverview;
  skills: SkillProgressView[];
  roadmaps: RoadmapSummaryView[];
  assessmentStats: AssessmentStatsView;
  /** Submitted attempts ordered oldest → newest (for the trend chart). */
  assessmentHistory: AssessmentHistoryPointView[];
  /** Up to the most recent open recommendations. */
  recommendations: RecommendationView[];
}

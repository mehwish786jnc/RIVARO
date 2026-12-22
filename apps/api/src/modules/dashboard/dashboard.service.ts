import type { DashboardView } from '@rivaro/shared';
import type { SkillPriority, TopicStatus } from '@rivaro/shared';
import { prisma } from '../../lib/prisma.js';
import { buildDashboard, type DashboardInputs } from './dashboard.aggregate.js';

const RECENT_RECOMMENDATIONS = 8;

/**
 * Loads every row the dashboard needs for one user (strictly owner-scoped) and
 * hands them to the pure aggregator. All numbers are therefore server-sourced
 * from the user's own persisted data — nothing is fabricated or client-computed.
 */
export async function getDashboard(ownerId: string): Promise<DashboardView> {
  const [jobDescriptions, topics, progress, attempts, recommendations] = await Promise.all([
    // Roles: count, approval, and interview dates for roadmap summaries.
    prisma.jobDescription.findMany({
      where: { ownerId },
      select: {
        id: true,
        interviewDate: true,
        analysis: { select: { approved: true, jobTitle: true } },
        plan: { select: { id: true, interviewDate: true } },
      },
    }),
    // Every topic under the user's roles, with its skill + role context.
    prisma.topic.findMany({
      where: { skill: { analysis: { jobDescription: { ownerId } } } },
      select: {
        id: true,
        name: true,
        skillId: true,
        skill: {
          select: {
            name: true,
            priority: true,
            analysis: {
              select: { jobTitle: true, jobDescription: { select: { id: true } } },
            },
          },
        },
      },
    }),
    prisma.topicProgress.findMany({
      where: { ownerId },
      select: { topicId: true, status: true },
    }),
    // Submitted attempts only — these carry a real score + pass flag.
    prisma.assessmentAttempt.findMany({
      where: { ownerId, status: 'SUBMITTED', submittedAt: { not: null } },
      select: {
        id: true,
        attemptNumber: true,
        score: true,
        passed: true,
        submittedAt: true,
        assessment: { select: { topicId: true, topic: { select: { name: true } } } },
      },
    }),
    prisma.revisionRecommendation.findMany({
      where: { ownerId, resolved: false },
      orderBy: { createdAt: 'desc' },
      take: RECENT_RECOMMENDATIONS,
      select: { id: true, reason: true, content: true, topicId: true, createdAt: true },
    }),
  ]);

  const inputs: DashboardInputs = {
    jobDescriptionCount: jobDescriptions.length,
    approvedRoleCount: jobDescriptions.filter((j) => j.analysis?.approved === true).length,
    topics: topics.map((t) => ({
      id: t.id,
      name: t.name,
      skillId: t.skillId,
      skillName: t.skill.name,
      priority: t.skill.priority as SkillPriority,
      jobTitle: t.skill.analysis.jobTitle,
      jobDescriptionId: t.skill.analysis.jobDescription.id,
    })),
    progress: progress.map((p) => ({ topicId: p.topicId, status: p.status as TopicStatus })),
    // A "roadmap" exists once a plan has been generated for the role.
    roadmaps: jobDescriptions
      .filter((j) => j.plan !== null)
      .map((j) => ({
        jobDescriptionId: j.id,
        jobTitle: j.analysis?.jobTitle ?? null,
        interviewDate: j.plan?.interviewDate ?? j.interviewDate ?? null,
      })),
    attempts: attempts
      .filter((a): a is typeof a & { score: number; passed: boolean; submittedAt: Date } =>
        a.score !== null && a.passed !== null && a.submittedAt !== null,
      )
      .map((a) => ({
        attemptId: a.id,
        topicId: a.assessment.topicId,
        topicName: a.assessment.topic.name,
        attemptNumber: a.attemptNumber,
        score: a.score,
        passed: a.passed,
        submittedAt: a.submittedAt,
      })),
    recommendations: recommendations.map((r) => ({
      id: r.id,
      reason: r.reason,
      content: r.content,
      topicId: r.topicId,
      createdAt: r.createdAt,
    })),
    now: new Date(),
  };

  return buildDashboard(inputs);
}

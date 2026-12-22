import { randomUUID } from 'node:crypto';
import { AITopicPlanSchema } from '@rivaro/shared';
import type { Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma.js';
import { ApiError } from '../../lib/errors.js';
import { logger } from '../../lib/logger.js';
import { getAIProvider } from '../../lib/ai/index.js';
import { TOPIC_SYSTEM, buildTopicPrompt, type SkillBrief } from './prep.prompts.js';

interface SkillRow {
  id: string;
  name: string;
  priority: Prisma.SkillGetPayload<true>['priority'];
  weight: number;
  order: number;
}

export interface ApprovedAnalysis {
  analysisId: string;
  jobTitle: string | null;
  skills: SkillRow[];
}

const norm = (s: string): string => s.trim().toLowerCase();

/**
 * Loads a job description's analysis, scoped to its owner, and asserts it has
 * been approved — the gate that unlocks roadmap generation. 404s (not 403) so
 * existence is never leaked.
 */
export async function loadApprovedAnalysis(
  ownerId: string,
  jdId: string,
): Promise<ApprovedAnalysis> {
  const jd = await prisma.jobDescription.findFirst({
    where: { id: jdId, ownerId },
    select: {
      analysis: {
        select: {
          id: true,
          approved: true,
          jobTitle: true,
          skills: {
            orderBy: { order: 'asc' },
            select: { id: true, name: true, priority: true, weight: true, order: true },
          },
        },
      },
    },
  });
  if (!jd) throw ApiError.notFound('Job description not found');
  if (!jd.analysis) throw ApiError.badRequest('Analyze the job description first.');
  if (!jd.analysis.approved) {
    throw ApiError.badRequest('Approve the skill map before building a roadmap.');
  }
  if (jd.analysis.skills.length === 0) {
    throw ApiError.badRequest('The skill map has no skills to plan from.');
  }
  return {
    analysisId: jd.analysis.id,
    jobTitle: jd.analysis.jobTitle,
    skills: jd.analysis.skills,
  };
}

/** True when at least one topic already exists for this analysis's skills. */
export async function topicsExist(analysis: ApprovedAnalysis): Promise<boolean> {
  const count = await prisma.topic.count({
    where: { skillId: { in: analysis.skills.map((s) => s.id) } },
  });
  return count > 0;
}

/**
 * Generates a topic breakdown for the approved skill map via the AI provider,
 * then persists Topics + Subtopics. Each AI topic is mapped back to its skill
 * by name; anything unmatched is attached to the highest-priority skill so no
 * generated content is silently dropped. On AI/transport failure we throw —
 * we never fabricate topics to paper over a model problem.
 *
 * Regeneration (`force`) replaces existing topics, which cascades their
 * subtopics, learning content, progress and assessments — so it is opt-in only.
 */
export async function generateTopics(analysis: ApprovedAnalysis): Promise<void> {
  const provider = getAIProvider();
  const briefs: SkillBrief[] = analysis.skills.map((s) => ({
    name: s.name,
    priority: s.priority,
    weight: s.weight,
  }));

  const { data, model } = await provider.generateJSON({
    system: TOPIC_SYSTEM,
    prompt: buildTopicPrompt(briefs, analysis.jobTitle),
    schema: AITopicPlanSchema,
  });

  // Map each generated topic to a skill by exact (normalised) name, falling
  // back to the highest-priority skill (skills are ordered best-first).
  const byName = new Map<string, SkillRow>();
  for (const s of analysis.skills) byName.set(norm(s.name), s);
  const fallback = analysis.skills[0];
  if (!fallback) throw ApiError.badRequest('The skill map has no skills to plan from.');

  // Group topics under their resolved skill, preserving skill order then AI order.
  const grouped = new Map<string, { skill: SkillRow; topics: typeof data.topics }>();
  for (const s of analysis.skills) grouped.set(s.id, { skill: s, topics: [] });
  for (const t of data.topics) {
    const skill = byName.get(norm(t.skillName)) ?? fallback;
    grouped.get(skill.id)?.topics.push(t);
  }

  // Build the rows up-front with explicit ids so Topics and their Subtopics can
  // be written with two bulk `createMany` calls instead of one round-trip per
  // topic. Over a pooled remote database the per-row loop easily exceeded the
  // 5s interactive-transaction limit; batching keeps the write fast and atomic.
  const topicRows: Prisma.TopicCreateManyInput[] = [];
  const subtopicRows: Prisma.SubtopicCreateManyInput[] = [];
  let order = 0;
  for (const { skill, topics } of grouped.values()) {
    for (const t of topics) {
      order += 1;
      const topicId = randomUUID();
      topicRows.push({
        id: topicId,
        skillId: skill.id,
        name: t.name,
        overview: t.overview,
        priority: skill.priority,
        difficulty: t.difficulty,
        estimatedMinutes: t.estimatedMinutes,
        learningObjectives: t.learningObjectives,
        order,
      });
      t.subtopics.forEach((name, i) => subtopicRows.push({ topicId, name, order: i }));
    }
  }

  if (topicRows.length === 0) {
    // Model returned topics but none survived mapping — treat as a failure
    // rather than persisting an empty breakdown.
    throw ApiError.upstream('The model did not return any usable topics. Please try again.');
  }

  await prisma.$transaction(
    async (tx) => {
      // Replace any existing topics for these skills (force-regenerate path).
      await tx.topic.deleteMany({ where: { skillId: { in: analysis.skills.map((s) => s.id) } } });
      await tx.topic.createMany({ data: topicRows });
      if (subtopicRows.length > 0) await tx.subtopic.createMany({ data: subtopicRows });
    },
    { timeout: 20_000 },
  );

  logger.info({ analysisId: analysis.analysisId, topics: order, model }, 'Generated topics');
}

/** Ensures topics exist for the analysis, generating them if missing or forced. */
export async function ensureTopics(
  analysis: ApprovedAnalysis,
  opts: { force?: boolean } = {},
): Promise<void> {
  if (!opts.force && (await topicsExist(analysis))) return;
  await generateTopics(analysis);
}

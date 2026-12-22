import { AILearningContentSchema, type TopicView, type TopicStatus } from '@rivaro/shared';
import { prisma } from '../../lib/prisma.js';
import { ApiError } from '../../lib/errors.js';
import { logger } from '../../lib/logger.js';
import { getAIProvider } from '../../lib/ai/index.js';
import { LEARNING_SYSTEM, buildLearningPrompt } from './prep.prompts.js';
import { TOPIC_INCLUDE, toTopicView, type TopicWithRelations } from './prep.serialize.js';

/** Loads a topic scoped to its owner (Topic → Skill → Analysis → JD.ownerId). */
async function loadOwnedTopic(ownerId: string, topicId: string): Promise<TopicWithRelations> {
  const topic = await prisma.topic.findFirst({
    where: { id: topicId, skill: { analysis: { jobDescription: { ownerId } } } },
    include: TOPIC_INCLUDE,
  });
  if (!topic) throw ApiError.notFound('Topic not found');
  return topic;
}

function toStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((v): v is string => typeof v === 'string');
}

/** Returns a topic with its subtopics and any generated learning content. */
export async function getTopic(ownerId: string, topicId: string): Promise<TopicView> {
  const topic = await loadOwnedTopic(ownerId, topicId);
  return toTopicView(topic, { withContent: true });
}

/**
 * Generates learning content for a topic via the AI provider and persists it as
 * ordered LearningResource rows, replacing any previous content. Generating for
 * the first time also moves the topic to IN_PROGRESS. Idempotent unless `force`:
 * if content already exists we return it rather than spending another AI call.
 * On AI failure we throw — never fabricate content.
 */
export async function generateLearning(
  ownerId: string,
  topicId: string,
  opts: { force?: boolean } = {},
): Promise<TopicView> {
  const topic = await loadOwnedTopic(ownerId, topicId);
  if (topic.resources.length > 0 && !opts.force) {
    return toTopicView(topic, { withContent: true });
  }

  const jobTitle =
    (
      await prisma.topic.findUnique({
        where: { id: topicId },
        select: { skill: { select: { analysis: { select: { jobTitle: true } } } } },
      })
    )?.skill.analysis.jobTitle ?? null;

  const provider = getAIProvider();
  const { data, model } = await provider.generateJSON({
    system: LEARNING_SYSTEM,
    prompt: buildLearningPrompt({
      topicName: topic.name,
      overview: topic.overview,
      skillName: topic.skill.name,
      jobTitle,
      objectives: toStringArray(topic.learningObjectives),
      subtopics: topic.subtopics.map((s) => s.name),
    }),
    schema: AILearningContentSchema,
  });

  await prisma.$transaction(async (tx) => {
    await tx.learningResource.deleteMany({ where: { topicId } });
    await tx.learningResource.createMany({
      data: data.sections.map((s, i) => ({
        topicId,
        kind: s.kind,
        title: s.title,
        content: s.content,
        order: i,
      })),
    });
    // First time learning this topic → mark it in progress (don't downgrade a
    // topic the user already completed).
    await tx.topicProgress.upsert({
      where: { ownerId_topicId: { ownerId, topicId } },
      create: { ownerId, topicId, status: 'IN_PROGRESS' },
      update: {},
    });
  });

  logger.info({ topicId, sections: data.sections.length, model }, 'Generated learning content');
  return getTopic(ownerId, topicId);
}

/** Sets the user's status for a topic (persisted per owner). */
export async function setTopicProgress(
  ownerId: string,
  topicId: string,
  status: TopicStatus,
): Promise<TopicView> {
  // Ownership check before writing progress.
  await loadOwnedTopic(ownerId, topicId);

  await prisma.topicProgress.upsert({
    where: { ownerId_topicId: { ownerId, topicId } },
    create: {
      ownerId,
      topicId,
      status,
      completedAt: status === 'COMPLETED' ? new Date() : null,
    },
    update: {
      status,
      completedAt: status === 'COMPLETED' ? new Date() : null,
    },
  });

  return getTopic(ownerId, topicId);
}

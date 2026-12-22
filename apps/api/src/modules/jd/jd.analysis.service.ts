import type { UpdateAnalysisInput } from '@rivaro/shared';
import { AIJDAnalysisSchema } from '@rivaro/shared';
import type { Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma.js';
import { ApiError } from '../../lib/errors.js';
import { logger } from '../../lib/logger.js';
import { getAIProvider } from '../../lib/ai/index.js';
import { JD_ANALYSIS_SYSTEM, buildJDAnalysisPrompt } from './jd.prompts.js';
import { normalizeWeights, type WeightedSkill } from './jd.weights.js';
import { getJobDescriptionOrThrow } from './jd.service.js';

/** Persists a normalised skill set, replacing any existing skills atomically. */
async function replaceSkills(
  tx: Prisma.TransactionClient,
  analysisId: string,
  skills: WeightedSkill[],
): Promise<void> {
  const normalized = normalizeWeights(skills);
  await tx.skill.deleteMany({ where: { analysisId } });
  if (normalized.length > 0) {
    await tx.skill.createMany({
      data: normalized.map((s) => ({
        analysisId,
        name: s.name,
        priority: s.priority,
        weight: s.weight,
        isExplicit: s.isExplicit,
        category: s.category,
        order: s.order,
      })),
    });
  }
}

/**
 * Runs AI analysis for a job description: marks it PROCESSING, calls the model
 * for validated structured JSON, normalises skill weights to sum to 100, and
 * persists the result (status COMPLETE, approved=false). On any failure the
 * analysis is marked FAILED and a clear error is surfaced — we never fabricate
 * a result to paper over an AI/transport problem.
 */
export async function runAnalysis(ownerId: string, jdId: string) {
  // Ownership check + load raw text.
  const jd = await prisma.jobDescription.findFirst({
    where: { id: jdId, ownerId },
    select: { id: true, title: true, rawText: true },
  });
  if (!jd) throw ApiError.notFound('Job description not found');

  const provider = getAIProvider();

  await prisma.jDAnalysis.upsert({
    where: { jobDescriptionId: jd.id },
    update: { status: 'PROCESSING' },
    create: { jobDescriptionId: jd.id, status: 'PROCESSING' },
  });

  try {
    const { data, raw, model } = await provider.generateJSON({
      system: JD_ANALYSIS_SYSTEM,
      prompt: buildJDAnalysisPrompt(jd.rawText),
      schema: AIJDAnalysisSchema,
    });

    await prisma.$transaction(async (tx) => {
      const analysis = await tx.jDAnalysis.update({
        where: { jobDescriptionId: jd.id },
        data: {
          status: 'COMPLETE',
          jobTitle: data.jobTitle ?? jd.title ?? null,
          experienceYears: data.experienceYears ?? null,
          summary: data.summary,
          responsibilities: data.responsibilities,
          competencies: data.competencies,
          interviewTopics: data.interviewTopics,
          model,
          rawResponse: raw as object,
          approved: false,
        },
      });
      await replaceSkills(tx, analysis.id, data.skills);
    });

    return getJobDescriptionOrThrow(ownerId, jd.id);
  } catch (err) {
    await prisma.jDAnalysis
      .update({ where: { jobDescriptionId: jd.id }, data: { status: 'FAILED' } })
      .catch(() => undefined);
    if (err instanceof ApiError) throw err;
    logger.error({ err, jdId: jd.id }, 'JD analysis failed');
    throw ApiError.upstream('AI analysis failed. Please try again.');
  }
}

/**
 * Edits a completed analysis before approval (fix the summary, adjust skills
 * and weights). Editing a yet-to-be-run or failed analysis is rejected. Any
 * skill change re-normalises weights to sum to 100 and clears the approval.
 */
export async function updateAnalysis(
  ownerId: string,
  jdId: string,
  input: UpdateAnalysisInput,
) {
  const analysis = await prisma.jDAnalysis.findFirst({
    where: { jobDescriptionId: jdId, jobDescription: { ownerId } },
    select: { id: true, status: true },
  });
  if (!analysis) throw ApiError.notFound('Analysis not found');
  if (analysis.status !== 'COMPLETE') {
    throw ApiError.badRequest('Run the analysis before editing it.');
  }

  await prisma.$transaction(async (tx) => {
    await tx.jDAnalysis.update({
      where: { id: analysis.id },
      data: {
        ...(input.jobTitle !== undefined ? { jobTitle: input.jobTitle } : {}),
        ...(input.experienceYears !== undefined
          ? { experienceYears: input.experienceYears }
          : {}),
        ...(input.summary !== undefined ? { summary: input.summary } : {}),
        // Editing invalidates prior approval; the user re-approves the new map.
        ...(input.skills ? { approved: false } : {}),
      },
    });
    if (input.skills) {
      await replaceSkills(
        tx,
        analysis.id,
        input.skills.map((s) => ({
          name: s.name,
          priority: s.priority,
          weight: s.weight,
          isExplicit: s.isExplicit,
          category: s.category ?? null,
        })),
      );
    }
  });

  return getJobDescriptionOrThrow(ownerId, jdId);
}

/** Approves a completed analysis, unlocking roadmap generation (Phase 3). */
export async function approveAnalysis(ownerId: string, jdId: string) {
  const analysis = await prisma.jDAnalysis.findFirst({
    where: { jobDescriptionId: jdId, jobDescription: { ownerId } },
    select: { id: true, status: true, skills: { select: { id: true } } },
  });
  if (!analysis) throw ApiError.notFound('Analysis not found');
  if (analysis.status !== 'COMPLETE') {
    throw ApiError.badRequest('Run the analysis before approving it.');
  }
  if (analysis.skills.length === 0) {
    throw ApiError.badRequest('Add at least one skill before approving.');
  }

  await prisma.jDAnalysis.update({
    where: { id: analysis.id },
    data: { approved: true },
  });

  return getJobDescriptionOrThrow(ownerId, jdId);
}

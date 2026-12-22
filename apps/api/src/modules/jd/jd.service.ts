import type { Prisma } from '@prisma/client';
import type { JDSourceType } from '@rivaro/shared';
import { prisma } from '../../lib/prisma.js';
import { ApiError } from '../../lib/errors.js';

/** Standard include so every read returns the analysis + ordered skills. */
export const JD_INCLUDE = {
  analysis: { include: { skills: { orderBy: { order: 'asc' } } } },
} satisfies Prisma.JobDescriptionInclude;

export interface CreateJDData {
  title: string | null;
  company: string | null;
  sourceType: JDSourceType;
  rawText: string;
  fileName: string | null;
  fileSize: number | null;
  interviewDate: Date | null;
  dailyHours: number | null;
}

export async function createJobDescription(ownerId: string, data: CreateJDData) {
  return prisma.jobDescription.create({
    data: { ownerId, ...data },
    include: JD_INCLUDE,
  });
}

export async function listJobDescriptions(ownerId: string) {
  return prisma.jobDescription.findMany({
    where: { ownerId },
    orderBy: { createdAt: 'desc' },
    include: JD_INCLUDE,
  });
}

/** Loads a JD scoped to its owner; 404s (not 403) so existence is not leaked. */
export async function getJobDescriptionOrThrow(ownerId: string, id: string) {
  const jd = await prisma.jobDescription.findFirst({
    where: { id, ownerId },
    include: JD_INCLUDE,
  });
  if (!jd) throw ApiError.notFound('Job description not found');
  return jd;
}

export async function deleteJobDescription(ownerId: string, id: string): Promise<void> {
  const existing = await prisma.jobDescription.findFirst({
    where: { id, ownerId },
    select: { id: true },
  });
  if (!existing) throw ApiError.notFound('Job description not found');
  // Cascade removes the analysis, skills, and any downstream plan.
  await prisma.jobDescription.delete({ where: { id } });
}

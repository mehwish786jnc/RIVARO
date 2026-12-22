import type { Prisma } from '@prisma/client';
import type {
  JDAnalysisView,
  JobDescriptionView,
  SkillView,
  SkillPriority,
} from '@rivaro/shared';

export type JDWithAnalysis = Prisma.JobDescriptionGetPayload<{
  include: { analysis: { include: { skills: true } } };
}>;

type AnalysisWithSkills = NonNullable<JDWithAnalysis['analysis']>;

const RAW_PREVIEW_CHARS = 600;

/** Coerces a Prisma Json column into a clean string[]. */
function toStringArray(value: Prisma.JsonValue | null | undefined): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((v): v is string => typeof v === 'string');
}

function toSkillView(skill: AnalysisWithSkills['skills'][number]): SkillView {
  return {
    id: skill.id,
    name: skill.name,
    priority: skill.priority as SkillPriority,
    weight: skill.weight,
    isExplicit: skill.isExplicit,
    category: skill.category,
    order: skill.order,
  };
}

function toAnalysisView(analysis: AnalysisWithSkills): JDAnalysisView {
  return {
    id: analysis.id,
    status: analysis.status,
    jobTitle: analysis.jobTitle,
    experienceYears: analysis.experienceYears,
    summary: analysis.summary,
    responsibilities: toStringArray(analysis.responsibilities),
    competencies: toStringArray(analysis.competencies),
    interviewTopics: toStringArray(analysis.interviewTopics),
    model: analysis.model,
    approved: analysis.approved,
    skills: [...analysis.skills]
      .sort((a, b) => a.order - b.order)
      .map(toSkillView),
    createdAt: analysis.createdAt.toISOString(),
    updatedAt: analysis.updatedAt.toISOString(),
  };
}

/**
 * Serialises a job description for the API response. `full` includes the entire
 * extracted text (detail view); otherwise only a short preview is sent to keep
 * list payloads small.
 */
export function toJDView(
  jd: JDWithAnalysis,
  opts: { full?: boolean } = {},
): JobDescriptionView {
  return {
    id: jd.id,
    title: jd.title,
    company: jd.company,
    sourceType: jd.sourceType,
    fileName: jd.fileName,
    fileSize: jd.fileSize,
    interviewDate: jd.interviewDate ? jd.interviewDate.toISOString() : null,
    dailyHours: jd.dailyHours,
    rawTextPreview: jd.rawText.slice(0, RAW_PREVIEW_CHARS),
    ...(opts.full ? { rawText: jd.rawText } : {}),
    createdAt: jd.createdAt.toISOString(),
    updatedAt: jd.updatedAt.toISOString(),
    analysis: jd.analysis ? toAnalysisView(jd.analysis) : null,
  };
}

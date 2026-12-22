import { useNavigate, useParams, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  Sparkles,
  BookOpen,
  Target,
  Lightbulb,
  Code2,
  MessageSquareQuote,
  ListChecks,
  Clock,
  CheckCircle2,
  RotateCcw,
  Layers,
  ClipboardCheck,
} from 'lucide-react';
import type { TopicStatus, LearningResourceView } from '@rivaro/shared';
import { useTopic, useGenerateLearning, useSetTopicProgress } from '@/features/prep/usePrep';
import { TopicStatusBadge, DifficultyBadge } from '@/features/prep/prepBadges';
import { formatMinutes } from '@/features/prep/format';
import { PriorityBadge } from '@/features/jd/badges';
import { Spinner } from '@/components/Spinner';
import { Alert } from '@/components/Alert';
import { toApiError } from '@/lib/api';

const KIND_META: Record<string, { label: string; Icon: typeof BookOpen }> = {
  overview: { label: 'Overview', Icon: BookOpen },
  explanation: { label: 'Explanation', Icon: Lightbulb },
  example: { label: 'Worked example', Icon: Code2 },
  scenario: { label: 'Interview scenario', Icon: MessageSquareQuote },
  keypoints: { label: 'Key takeaways', Icon: ListChecks },
};

/** Minimal, safe content renderer: paragraphs + "- " bullet lists. No raw HTML. */
function Content({ text }: { text: string }) {
  const blocks = text.split(/\n{2,}/).map((b) => b.trim()).filter(Boolean);
  return (
    <div className="space-y-3 text-sm leading-relaxed text-slate-300">
      {blocks.map((block, i) => {
        const lines = block.split('\n').map((l) => l.trim());
        const bullets = lines.filter((l) => /^[-*]\s+/.test(l));
        if (bullets.length > 0 && bullets.length === lines.length) {
          return (
            <ul key={i} className="list-disc space-y-1.5 pl-5 marker:text-brand-400">
              {bullets.map((l, j) => (
                <li key={j}>{l.replace(/^[-*]\s+/, '')}</li>
              ))}
            </ul>
          );
        }
        return <p key={i} className="whitespace-pre-wrap">{block}</p>;
      })}
    </div>
  );
}

function Section({ resource, index }: { resource: LearningResourceView; index: number }) {
  const meta = KIND_META[resource.kind] ?? { label: resource.kind, Icon: BookOpen };
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay: Math.min(index * 0.05, 0.3) }}
      className="card"
    >
      <div className="mb-3 flex items-center gap-2">
        <div className="grid h-8 w-8 place-items-center rounded-lg border border-white/10 bg-white/[0.04] text-brand-400">
          <meta.Icon className="h-4 w-4" strokeWidth={2} />
        </div>
        <h3 className="hud-label text-slate-400">{resource.title || meta.label}</h3>
      </div>
      <Content text={resource.content} />
    </motion.div>
  );
}

export function TopicPage() {
  const { topicId = '' } = useParams<{ topicId: string }>();
  const navigate = useNavigate();
  const { data: topic, isLoading, isError, error } = useTopic(topicId);
  const learn = useGenerateLearning(topicId);
  const progress = useSetTopicProgress(topicId);

  if (isLoading) {
    return (
      <div className="card">
        <Spinner label="Loading topic…" />
      </div>
    );
  }

  if (isError || !topic) {
    const apiErr = toApiError(error);
    return (
      <div className="space-y-4">
        <button onClick={() => navigate(-1)} className="inline-flex items-center gap-1.5 text-sm text-slate-400 hover:text-slate-200">
          <ArrowLeft className="h-4 w-4" strokeWidth={2} /> Back
        </button>
        <Alert variant="error">
          <span className="font-mono text-xs opacity-80">[{apiErr.code}]</span> {apiErr.message}
        </Alert>
      </div>
    );
  }

  const learnErr = learn.isError ? toApiError(learn.error) : null;

  function setStatus(status: TopicStatus) {
    progress.mutate(status);
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="space-y-3">
        <button onClick={() => navigate(-1)} className="inline-flex items-center gap-1.5 text-sm text-slate-400 transition-colors hover:text-slate-200">
          <ArrowLeft className="h-4 w-4" strokeWidth={2} /> Back to roadmap
        </button>
        <p className="hud-label text-brand-300">{topic.skillName}</p>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">{topic.name}</h1>
          <TopicStatusBadge status={topic.status} />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <PriorityBadge priority={topic.priority} />
          <DifficultyBadge difficulty={topic.difficulty} />
          <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
            <Clock className="h-3.5 w-3.5" strokeWidth={2} />
            {formatMinutes(topic.estimatedMinutes)}
          </span>
        </div>
        {topic.overview ? <p className="text-slate-400">{topic.overview}</p> : null}
      </motion.div>

      {/* Objectives + subtopics */}
      {(topic.learningObjectives.length > 0 || topic.subtopics.length > 0) ? (
        <div className="grid gap-4 sm:grid-cols-2">
          {topic.learningObjectives.length > 0 ? (
            <div className="card">
              <h3 className="hud-label mb-3 flex items-center gap-1.5 text-slate-400">
                <Target className="h-3.5 w-3.5" strokeWidth={2} /> Objectives
              </h3>
              <ul className="space-y-2 text-sm text-slate-300">
                {topic.learningObjectives.map((o, i) => (
                  <li key={i} className="flex gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-400" />
                    {o}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          {topic.subtopics.length > 0 ? (
            <div className="card">
              <h3 className="hud-label mb-3 flex items-center gap-1.5 text-slate-400">
                <Layers className="h-3.5 w-3.5" strokeWidth={2} /> Subtopics
              </h3>
              <ul className="flex flex-wrap gap-2">
                {topic.subtopics.map((s) => (
                  <li key={s.id} className="rounded-md border border-white/10 bg-white/[0.04] px-2 py-1 text-xs text-slate-300">
                    {s.name}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Learning content */}
      {learnErr ? (
        <Alert variant="error">
          <span className="font-mono text-xs opacity-80">[{learnErr.code}]</span> {learnErr.message}
        </Alert>
      ) : null}

      {learn.isPending ? (
        <div className="card flex flex-col items-center gap-4 py-12 text-center">
          <span className="h-9 w-9 animate-spin rounded-full border-2 border-white/15 border-t-brand-400" />
          <div>
            <h3 className="font-semibold text-white">Generating your lesson…</h3>
            <p className="mt-1 text-sm text-slate-400">
              Writing an explanation, a worked example, and an interview scenario. This can take a
              minute on a local model.
            </p>
          </div>
        </div>
      ) : topic.resources && topic.resources.length > 0 ? (
        <div className="space-y-4">
          {topic.resources.map((r, i) => (
            <Section key={r.id} resource={r} index={i} />
          ))}
          <div className="flex justify-end">
            <button onClick={() => learn.mutate(true)} className="btn-ghost px-3 py-1.5 text-xs">
              <RotateCcw className="h-3.5 w-3.5" strokeWidth={2} />
              Regenerate lesson
            </button>
          </div>
        </div>
      ) : (
        <div className="card relative flex flex-col items-center gap-4 overflow-hidden py-12 text-center">
          <div className="pointer-events-none absolute left-1/2 top-0 h-40 w-40 -translate-x-1/2 rounded-full bg-brand-500/[0.08] blur-3xl" />
          <div className="relative grid h-14 w-14 place-items-center rounded-2xl border border-white/10 bg-white/[0.04] text-brand-400">
            <BookOpen className="h-6 w-6" strokeWidth={1.75} />
          </div>
          <div className="relative">
            <h3 className="text-lg font-semibold text-white">Generate your lesson</h3>
            <p className="mt-1 max-w-md text-sm text-slate-400">
              Create focused study material for this topic — concepts, a worked example, and a
              realistic interview scenario.
            </p>
          </div>
          <button onClick={() => learn.mutate(false)} className="btn-primary relative">
            <Sparkles className="h-4 w-4" strokeWidth={2} />
            Generate lesson
          </button>
        </div>
      )}

      {/* Assessment CTA */}
      <Link
        to={`/topics/${topicId}/assessment`}
        className="card group relative flex items-center justify-between gap-3 overflow-hidden transition-colors hover:border-brand-400/40"
      >
        <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-brand-500/[0.08] blur-3xl opacity-0 transition-opacity group-hover:opacity-100" />
        <div className="relative flex items-center gap-3">
          <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-white/10 bg-white/[0.04] text-brand-400">
            <ClipboardCheck className="h-5 w-5" strokeWidth={2} />
          </div>
          <div>
            <h3 className="font-semibold text-white">Test yourself</h3>
            <p className="text-sm text-slate-400">
              Take a scored assessment to prove you&apos;ve got this topic.
            </p>
          </div>
        </div>
        <span className="relative hidden shrink-0 items-center gap-1 text-sm font-medium text-brand-400 transition-colors group-hover:text-brand-300 sm:inline-flex">
          Start
          <ClipboardCheck className="h-4 w-4" strokeWidth={2} />
        </span>
      </Link>

      {/* Progress controls */}
      <div className="card sticky bottom-4 flex flex-col items-center justify-between gap-3 sm:flex-row">
        <div>
          <h3 className="font-semibold text-white">Track your progress</h3>
          <p className="text-sm text-slate-400">Mark where you are — it syncs to your roadmap.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setStatus('NEEDS_REVISION')}
            disabled={progress.isPending}
            className="btn-secondary px-3 py-2 text-xs"
          >
            <RotateCcw className="h-3.5 w-3.5" strokeWidth={2} />
            Needs revision
          </button>
          <button
            onClick={() => setStatus(topic.status === 'COMPLETED' ? 'IN_PROGRESS' : 'COMPLETED')}
            disabled={progress.isPending}
            className={topic.status === 'COMPLETED' ? 'btn-secondary px-3 py-2 text-xs' : 'btn-primary px-3 py-2 text-xs'}
          >
            <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={2} />
            {topic.status === 'COMPLETED' ? 'Mark in progress' : 'Mark complete'}
          </button>
        </div>
      </div>
    </div>
  );
}

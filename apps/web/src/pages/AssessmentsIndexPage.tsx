import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ClipboardCheck, ArrowRight, Trophy, FileText, Plus, Map as MapIcon } from 'lucide-react';
import type { AssessmentListItemView } from '@rivaro/shared';
import { useAssessments } from '@/features/assessment/useAssessment';
import { PageHeader } from '@/components/PageHeader';
import { Spinner } from '@/components/Spinner';
import { Alert } from '@/components/Alert';
import { TopicStatusBadge } from '@/features/prep/prepBadges';
import { fadeUp, stagger } from '@/lib/animations';
import { toApiError } from '@/lib/api';

interface RoleGroup {
  jobDescriptionId: string;
  jobTitle: string;
  topics: AssessmentListItemView[];
  passed: number;
}

/** Groups the flat topic list by role and sorts topics by their roadmap order. */
function groupByRole(items: AssessmentListItemView[]): RoleGroup[] {
  const byRole = new Map<string, RoleGroup>();
  for (const item of items) {
    let group = byRole.get(item.jobDescriptionId);
    if (!group) {
      group = {
        jobDescriptionId: item.jobDescriptionId,
        jobTitle: item.jobTitle || 'Untitled role',
        topics: [],
        passed: 0,
      };
      byRole.set(item.jobDescriptionId, group);
    }
    group.topics.push(item);
    if (item.passed) group.passed += 1;
  }
  const groups = [...byRole.values()];
  for (const g of groups) g.topics.sort((a, b) => a.order - b.order);
  return groups;
}

/**
 * Assessments hub. Mirrors the roadmap: every topic in the user's roadmap(s)
 * appears here grouped by role — no manual per-topic setup — so any topic is
 * assessable in one click. Each card shows the topic's status and its best
 * score, and links into the per-topic runner (which generates on demand).
 */
export function AssessmentsIndexPage() {
  const { data: items, isLoading, isError, error, refetch, isFetching } = useAssessments();
  const apiErr = isError ? toApiError(error) : null;
  const groups = items ? groupByRole(items) : [];

  return (
    <div className="space-y-8">
      <PageHeader
        kicker="Assessments"
        icon={ClipboardCheck}
        title="Prove you're ready"
        subtitle="Every topic in your roadmap, ready to test. Pass one to mark that topic ready."
      />

      {isError ? (
        <Alert variant="error">
          <div className="flex items-center justify-between gap-3">
            <span>
              Couldn&apos;t load your assessments.{' '}
              <span className="font-mono text-xs opacity-80">[{apiErr?.code}] {apiErr?.message}</span>
            </span>
            <button onClick={() => refetch()} disabled={isFetching} className="btn-secondary px-3 py-1.5 text-xs">
              {isFetching ? 'Retrying…' : 'Retry'}
            </button>
          </div>
        </Alert>
      ) : null}

      {isLoading ? (
        <div className="card">
          <Spinner label="Loading your assessments…" />
        </div>
      ) : groups.length > 0 ? (
        <div className="space-y-8">
          {groups.map((group) => (
            <section key={group.jobDescriptionId} className="space-y-4">
              <div className="flex items-end justify-between gap-3">
                <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-white">
                  <MapIcon className="h-4 w-4 text-brand-400" strokeWidth={2} />
                  {group.jobTitle}
                </h2>
                <span className="text-xs text-slate-500">
                  {group.passed}/{group.topics.length} topics passed
                </span>
              </div>
              <motion.ul
                variants={stagger(0.05)}
                initial="hidden"
                animate="show"
                className="grid gap-4 sm:grid-cols-2"
              >
                {group.topics.map((item) => (
                  <motion.li key={item.topicId} variants={fadeUp}>
                    <TopicCard item={item} />
                  </motion.li>
                ))}
              </motion.ul>
            </section>
          ))}
        </div>
      ) : (
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="card relative flex flex-col items-center gap-4 overflow-hidden py-16 text-center">
          <div className="pointer-events-none absolute left-1/2 top-0 h-48 w-48 -translate-x-1/2 rounded-full bg-brand-500/[0.08] blur-3xl" />
          <div className="relative grid h-16 w-16 place-items-center rounded-2xl border border-white/10 bg-white/[0.04] text-brand-400">
            <FileText className="h-7 w-7" strokeWidth={1.75} />
          </div>
          <div className="relative">
            <h2 className="text-lg font-semibold text-white">No topics to test yet</h2>
            <p className="mt-1 max-w-md text-sm text-slate-400">
              Build a roadmap and its topics appear here automatically — ready to assess.
            </p>
          </div>
          <Link to="/roadmap" className="btn-primary relative">
            <Plus className="h-4 w-4" strokeWidth={2.5} />
            Go to roadmaps
          </Link>
        </motion.div>
      )}
    </div>
  );
}

function TopicCard({ item }: { item: AssessmentListItemView }) {
  const taken = item.bestScore !== null;
  const cta = taken ? 'Review' : item.hasAssessment ? 'Start' : 'Generate';
  return (
    <Link
      to={`/topics/${item.topicId}/assessment`}
      className="card group relative flex h-full flex-col gap-3 overflow-hidden transition-colors hover:border-brand-400/40"
    >
      <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-brand-500/[0.07] blur-3xl opacity-0 transition-opacity group-hover:opacity-100" />
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <div className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-white/10 bg-white/[0.04] text-brand-400">
            <ClipboardCheck className="h-4 w-4" strokeWidth={2} />
          </div>
          <div className="min-w-0">
            <h3 className="truncate font-semibold text-white group-hover:text-brand-300">{item.topicName}</h3>
            <p className="truncate text-sm text-slate-400">{item.skillName}</p>
          </div>
        </div>
        <TopicStatusBadge status={item.status} />
      </div>
      <div className="mt-auto flex items-center justify-between pt-2 text-xs">
        <span className="flex items-center gap-2 text-slate-500">
          {taken ? (
            <span className={item.passed ? 'text-emerald-300' : 'text-slate-400'}>Best {item.bestScore}%</span>
          ) : item.hasAssessment ? (
            <span>{item.questionTotal} questions · not taken</span>
          ) : (
            <span>Not generated yet</span>
          )}
          {item.passed ? (
            <span className="inline-flex items-center gap-1 text-emerald-300">
              <Trophy className="h-3 w-3" strokeWidth={2.25} /> Passed
            </span>
          ) : null}
        </span>
        <span className="inline-flex items-center gap-1 font-medium text-brand-400 transition-colors group-hover:text-brand-300">
          {cta}
          <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" strokeWidth={2.25} />
        </span>
      </div>
    </Link>
  );
}

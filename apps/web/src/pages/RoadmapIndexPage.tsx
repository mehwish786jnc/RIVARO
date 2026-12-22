import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Map as MapIcon, ArrowRight, Lock, FileText, Plus } from 'lucide-react';
import { useJobDescriptions } from '@/features/jd/useJD';
import { PageHeader } from '@/components/PageHeader';
import { Spinner } from '@/components/Spinner';
import { Alert } from '@/components/Alert';
import { fadeUp, stagger } from '@/lib/animations';
import { toApiError } from '@/lib/api';

/**
 * Roadmap hub: a roadmap belongs to a job description, so this lists the user's
 * roles and routes into each one's plan. Roles with an approved skill map are
 * ready to plan; the rest link back to finish approval first.
 */
export function RoadmapIndexPage() {
  const { data: items, isLoading, isError, error, refetch, isFetching } = useJobDescriptions();
  const apiErr = isError ? toApiError(error) : null;

  return (
    <div className="space-y-8">
      <PageHeader
        kicker="Preparation"
        icon={MapIcon}
        title="Roadmaps"
        subtitle="Build a day-by-day plan for each role you're preparing for."
      />

      {isError ? (
        <Alert variant="error">
          <div className="flex items-center justify-between gap-3">
            <span>
              Couldn&apos;t load your roles.{' '}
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
          <Spinner label="Loading your roles…" />
        </div>
      ) : items && items.length > 0 ? (
        <motion.ul variants={stagger(0.06)} initial="hidden" animate="show" className="grid gap-4 sm:grid-cols-2">
          {items.map((jd) => {
            const approved = jd.analysis?.approved;
            const title = jd.analysis?.jobTitle || jd.title || jd.fileName || 'Untitled role';
            return (
              <motion.li key={jd.id} variants={fadeUp}>
                <Link
                  to={approved ? `/jd/${jd.id}/roadmap` : `/jd/${jd.id}`}
                  className="card group relative flex h-full flex-col gap-3 overflow-hidden transition-colors hover:border-brand-400/40"
                >
                  <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-brand-500/[0.07] blur-3xl opacity-0 transition-opacity group-hover:opacity-100" />
                  <div className="flex items-start gap-3">
                    <div className={`mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-lg border ${approved ? 'border-white/10 bg-white/[0.04] text-brand-400' : 'border-white/10 bg-white/[0.04] text-slate-500'}`}>
                      {approved ? <MapIcon className="h-4 w-4" strokeWidth={2} /> : <Lock className="h-4 w-4" strokeWidth={2} />}
                    </div>
                    <div className="min-w-0">
                      <h2 className="truncate font-semibold text-white group-hover:text-brand-300">{title}</h2>
                      {jd.company ? <p className="truncate text-sm text-slate-400">{jd.company}</p> : null}
                    </div>
                  </div>
                  <div className="mt-auto flex items-center justify-between pt-2 text-xs">
                    <span className={approved ? 'text-emerald-300' : 'text-slate-500'}>
                      {approved ? 'Skill map approved · ready to plan' : 'Approve the skill map to plan'}
                    </span>
                    <span className="inline-flex items-center gap-1 font-medium text-brand-400 transition-colors group-hover:text-brand-300">
                      {approved ? 'Open roadmap' : 'Finish setup'}
                      <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" strokeWidth={2.25} />
                    </span>
                  </div>
                </Link>
              </motion.li>
            );
          })}
        </motion.ul>
      ) : (
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="card relative flex flex-col items-center gap-4 overflow-hidden py-16 text-center">
          <div className="pointer-events-none absolute left-1/2 top-0 h-48 w-48 -translate-x-1/2 rounded-full bg-brand-500/[0.08] blur-3xl" />
          <div className="relative grid h-16 w-16 place-items-center rounded-2xl border border-white/10 bg-white/[0.04] text-brand-400">
            <FileText className="h-7 w-7" strokeWidth={1.75} />
          </div>
          <div className="relative">
            <h2 className="text-lg font-semibold text-white">No roles yet</h2>
            <p className="mt-1 text-sm text-slate-400">Upload a job description to build your first roadmap.</p>
          </div>
          <Link to="/jd/new" className="btn-primary relative">
            <Plus className="h-4 w-4" strokeWidth={2.5} />
            Upload a job description
          </Link>
        </motion.div>
      )}
    </div>
  );
}

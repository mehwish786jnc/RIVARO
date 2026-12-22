import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Briefcase, FileText, Plus, Trash2, ArrowRight } from 'lucide-react';
import { useJobDescriptions, useDeleteJD } from '@/features/jd/useJD';
import { AnalysisStatusBadge } from '@/features/jd/badges';
import { PageHeader } from '@/components/PageHeader';
import { Spinner } from '@/components/Spinner';
import { Alert } from '@/components/Alert';
import { fadeUp, stagger } from '@/lib/animations';
import { toApiError } from '@/lib/api';

export function JobDescriptionsPage() {
  const { data: items, isLoading, isError, error, refetch, isFetching } = useJobDescriptions();
  const del = useDeleteJD();
  const apiErr = isError ? toApiError(error) : null;

  async function handleDelete(id: string, label: string) {
    if (!window.confirm(`Delete "${label}"? This removes its analysis and cannot be undone.`)) {
      return;
    }
    await del.mutateAsync(id);
  }

  return (
    <div className="space-y-8">
      <PageHeader
        kicker="Your library"
        icon={Briefcase}
        title="Job descriptions"
        subtitle="Upload a role, analyze it into a weighted skill map, then build your roadmap."
        action={
          <Link to="/jd/new" className="btn-primary">
            <Plus className="h-4 w-4" strokeWidth={2.5} />
            New job description
          </Link>
        }
      />

      {isError ? (
        <Alert variant="error">
          <div className="flex items-center justify-between gap-3">
            <span>
              Couldn&apos;t load your job descriptions.{' '}
              <span className="font-mono text-xs opacity-80">
                [{apiErr?.code}] {apiErr?.message}
              </span>
            </span>
            <button onClick={() => refetch()} disabled={isFetching} className="btn-secondary px-3 py-1.5 text-xs">
              {isFetching ? 'Retrying…' : 'Retry'}
            </button>
          </div>
        </Alert>
      ) : null}

      {isLoading ? (
        <div className="card">
          <Spinner label="Loading your job descriptions…" />
        </div>
      ) : items && items.length > 0 ? (
        <motion.ul
          variants={stagger(0.06)}
          initial="hidden"
          animate="show"
          className="grid gap-4 sm:grid-cols-2"
        >
          {items.map((jd) => (
            <motion.li key={jd.id} variants={fadeUp}>
              <div className="card group relative flex h-full flex-col gap-3 overflow-hidden transition-colors hover:border-brand-400/40">
                <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-brand-500/[0.07] blur-3xl opacity-0 transition-opacity group-hover:opacity-100" />
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-start gap-3">
                    <div className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-white/10 bg-white/[0.04] text-brand-400">
                      <FileText className="h-4 w-4" strokeWidth={2} />
                    </div>
                    <div className="min-w-0">
                      <Link to={`/jd/${jd.id}`} className="block">
                        <h2 className="truncate font-semibold text-white transition-colors hover:text-brand-300">
                          {jd.title || jd.fileName || 'Untitled role'}
                        </h2>
                      </Link>
                      {jd.company ? (
                        <p className="truncate text-sm text-slate-400">{jd.company}</p>
                      ) : null}
                    </div>
                  </div>
                  <AnalysisStatusBadge
                    status={jd.analysis?.status ?? null}
                    approved={jd.analysis?.approved}
                  />
                </div>

                <p className="line-clamp-3 text-sm text-slate-400">{jd.rawTextPreview}</p>

                <div className="mt-auto flex items-center justify-between pt-2 text-xs text-slate-500">
                  <span>
                    {jd.analysis?.skills.length
                      ? `${jd.analysis.skills.length} skills`
                      : jd.sourceType}
                    {' · '}
                    {new Date(jd.createdAt).toLocaleDateString()}
                  </span>
                  <div className="flex items-center gap-3">
                    <Link
                      to={`/jd/${jd.id}`}
                      className="inline-flex items-center gap-1 font-medium text-brand-400 transition-colors hover:text-brand-300"
                    >
                      Open
                      <ArrowRight className="h-3.5 w-3.5" strokeWidth={2.25} />
                    </Link>
                    <button
                      onClick={() => handleDelete(jd.id, jd.title || jd.fileName || 'this role')}
                      disabled={del.isPending}
                      className="inline-flex items-center gap-1 font-medium text-slate-500 transition-colors hover:text-red-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" strokeWidth={2} />
                      Delete
                    </button>
                  </div>
                </div>
              </div>
            </motion.li>
          ))}
        </motion.ul>
      ) : (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="card relative flex flex-col items-center gap-4 overflow-hidden py-16 text-center"
        >
          <div className="pointer-events-none absolute left-1/2 top-0 h-48 w-48 -translate-x-1/2 rounded-full bg-brand-500/[0.08] blur-3xl" />
          <div className="relative grid h-16 w-16 place-items-center rounded-2xl border border-white/10 bg-white/[0.04] text-brand-400">
            <FileText className="h-7 w-7" strokeWidth={1.75} />
          </div>
          <div className="relative">
            <h2 className="text-lg font-semibold text-white">No job descriptions yet</h2>
            <p className="mt-1 text-sm text-slate-400">
              Add the role you&apos;re preparing for and we&apos;ll turn it into a focused plan.
            </p>
          </div>
          <Link to="/jd/new" className="btn-primary relative">
            <Plus className="h-4 w-4" strokeWidth={2.5} />
            Upload your first JD
          </Link>
        </motion.div>
      )}
    </div>
  );
}

import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ChevronDown } from 'lucide-react';
import { useJobDescription } from '@/features/jd/useJD';
import { AnalysisPanel } from '@/features/jd/AnalysisPanel';
import { AnalysisStatusBadge } from '@/features/jd/badges';
import { PageHeader } from '@/components/PageHeader';
import { BackLink } from '@/components/BackLink';
import { Spinner } from '@/components/Spinner';
import { Alert } from '@/components/Alert';
import { toApiError } from '@/lib/api';

export function JDDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data: jd, isLoading, isError, error, refetch, isFetching } = useJobDescription(id);
  const [showText, setShowText] = useState(false);
  const apiErr = isError ? toApiError(error) : null;

  if (isLoading) {
    return (
      <div className="card">
        <Spinner label="Loading job description…" />
      </div>
    );
  }

  if (isError || !jd) {
    return (
      <div className="space-y-4">
        <BackLink to="/jd" label="Back to job descriptions" />
        <Alert variant="error">
          <div className="flex items-center justify-between gap-3">
            <span>
              Couldn&apos;t load this job description.{' '}
              <span className="font-mono text-xs opacity-80">
                [{apiErr?.code}] {apiErr?.message}
              </span>
            </span>
            <button onClick={() => refetch()} disabled={isFetching} className="btn-secondary px-3 py-1.5 text-xs">
              {isFetching ? 'Retrying…' : 'Retry'}
            </button>
          </div>
        </Alert>
      </div>
    );
  }

  const meta = [
    jd.company,
    jd.interviewDate ? `Interview ${new Date(jd.interviewDate).toLocaleDateString()}` : null,
    jd.dailyHours ? `${jd.dailyHours}h/day` : null,
    jd.fileName,
  ].filter(Boolean);

  return (
    <div className="space-y-6">
      <PageHeader
        title={jd.title || jd.fileName || 'Untitled role'}
        subtitle={meta.length > 0 ? meta.join(' · ') : undefined}
        back={<BackLink to="/jd" label="Back to job descriptions" />}
        action={<AnalysisStatusBadge status={jd.analysis?.status ?? null} approved={jd.analysis?.approved} />}
      />

      {/* Source text (collapsed) */}
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }} className="card">
        <button
          onClick={() => setShowText((v) => !v)}
          className="flex w-full items-center justify-between text-left"
        >
          <span className="hud-label text-slate-400">Source text</span>
          <ChevronDown
            className={`h-4 w-4 text-slate-500 transition-transform ${showText ? 'rotate-180' : ''}`}
            strokeWidth={2}
          />
        </button>
        {showText ? (
          <pre className="mt-3 max-h-80 overflow-auto whitespace-pre-wrap rounded-lg bg-ink-950/60 p-3 text-xs leading-relaxed text-slate-300">
            {jd.rawText ?? jd.rawTextPreview}
          </pre>
        ) : (
          <p className="mt-2 line-clamp-2 text-sm text-slate-500">{jd.rawTextPreview}</p>
        )}
      </motion.div>

      <AnalysisPanel jd={jd} />
    </div>
  );
}

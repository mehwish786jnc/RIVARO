import type { AnalysisStatus, SkillPriority } from '@rivaro/shared';

const PRIORITY_STYLES: Record<SkillPriority, string> = {
  CRITICAL: 'border-red-500/40 bg-red-500/10 text-red-300',
  HIGH: 'border-amber-500/40 bg-amber-500/10 text-amber-300',
  MEDIUM: 'border-brand-400/40 bg-brand-500/10 text-brand-200',
  LOW: 'border-slate-500/40 bg-slate-500/10 text-slate-300',
};

export function PriorityBadge({ priority }: { priority: SkillPriority }) {
  return (
    <span
      className={`rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${PRIORITY_STYLES[priority]} border`}
    >
      {priority}
    </span>
  );
}

const STATUS_META: Record<
  AnalysisStatus,
  { label: string; className: string; dot: string }
> = {
  PENDING: {
    label: 'Not analyzed',
    className: 'border-white/15 bg-white/[0.04] text-slate-400',
    dot: 'bg-slate-500',
  },
  PROCESSING: {
    label: 'Analyzing…',
    className: 'border-brand-400/40 bg-brand-500/10 text-brand-200',
    dot: 'bg-brand-400 animate-pulse',
  },
  COMPLETE: {
    label: 'Analyzed',
    className: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300',
    dot: 'bg-emerald-400',
  },
  FAILED: {
    label: 'Analysis failed',
    className: 'border-red-500/40 bg-red-500/10 text-red-300',
    dot: 'bg-red-400',
  },
};

export function AnalysisStatusBadge({
  status,
  approved,
}: {
  status: AnalysisStatus | null;
  approved?: boolean;
}) {
  if (approved) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-300">
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px] shadow-emerald-400" />
        Approved
      </span>
    );
  }
  const meta = STATUS_META[status ?? 'PENDING'];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${meta.className}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
      {meta.label}
    </span>
  );
}

import type { TopicStatus, Difficulty } from '@rivaro/shared';
import { Circle, CircleDashed, CheckCircle2, AlertTriangle } from 'lucide-react';

const STATUS_META: Record<
  TopicStatus,
  { label: string; className: string; Icon: typeof Circle }
> = {
  NOT_STARTED: {
    label: 'Not started',
    className: 'border-white/15 bg-white/[0.04] text-slate-400',
    Icon: Circle,
  },
  IN_PROGRESS: {
    label: 'In progress',
    className: 'border-brand-400/40 bg-brand-500/10 text-brand-200',
    Icon: CircleDashed,
  },
  COMPLETED: {
    label: 'Completed',
    className: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300',
    Icon: CheckCircle2,
  },
  NEEDS_REVISION: {
    label: 'Needs revision',
    className: 'border-amber-500/40 bg-amber-500/10 text-amber-300',
    Icon: AlertTriangle,
  },
};

export function TopicStatusBadge({ status }: { status: TopicStatus }) {
  const meta = STATUS_META[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${meta.className}`}
    >
      <meta.Icon className="h-3.5 w-3.5" strokeWidth={2} />
      {meta.label}
    </span>
  );
}

const DIFFICULTY_STYLES: Record<Difficulty, string> = {
  EASY: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300',
  MEDIUM: 'border-brand-400/40 bg-brand-500/10 text-brand-200',
  HARD: 'border-red-500/40 bg-red-500/10 text-red-300',
};

export function DifficultyBadge({ difficulty }: { difficulty: Difficulty }) {
  return (
    <span
      className={`rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide border ${DIFFICULTY_STYLES[difficulty]}`}
    >
      {difficulty}
    </span>
  );
}

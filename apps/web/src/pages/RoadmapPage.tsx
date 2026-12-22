import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Map as MapIcon,
  Sparkles,
  CalendarClock,
  RefreshCw,
  Settings2,
  AlertTriangle,
  ArrowRight,
  Clock,
  Layers,
  Coffee,
} from 'lucide-react';
import type { PreparationPlanView, PreparationDayView } from '@rivaro/shared';
import { useJobDescription } from '@/features/jd/useJD';
import {
  usePlan,
  useGeneratePlan,
  useUpdatePlan,
  useReplan,
  type GeneratePlanBody,
} from '@/features/prep/usePrep';
import { ProgressRing } from '@/features/prep/ProgressRing';
import { TopicStatusBadge, DifficultyBadge } from '@/features/prep/prepBadges';
import { formatMinutes, formatDay } from '@/features/prep/format';
import { PriorityBadge } from '@/features/jd/badges';
import { PageHeader } from '@/components/PageHeader';
import { BackLink } from '@/components/BackLink';
import { Spinner } from '@/components/Spinner';
import { Alert } from '@/components/Alert';
import { toApiError } from '@/lib/api';

function toDateInput(d: Date): string {
  const x = new Date(d);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
}

function isSameDay(iso: string, other: Date): boolean {
  const a = new Date(iso);
  return (
    a.getFullYear() === other.getFullYear() &&
    a.getMonth() === other.getMonth() &&
    a.getDate() === other.getDate()
  );
}

function daysUntil(iso: string): number {
  const ms = new Date(iso).getTime() - new Date().setHours(0, 0, 0, 0);
  return Math.max(0, Math.ceil(ms / (24 * 60 * 60 * 1000)));
}

export function RoadmapPage() {
  const { id = '' } = useParams<{ id: string }>();
  const { data: jd, isLoading: jdLoading } = useJobDescription(id);
  const { data: plan, isLoading: planLoading } = usePlan(id);

  if (jdLoading || planLoading) {
    return (
      <div className="card">
        <Spinner label="Loading your roadmap…" />
      </div>
    );
  }

  const approved = jd?.analysis?.approved;
  const title = jd?.analysis?.jobTitle || jd?.title || jd?.fileName || 'this role';

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="Preparation plan"
        icon={MapIcon}
        title="Your roadmap"
        subtitle={<>A day-by-day plan to the interview for <span className="text-slate-300">{title}</span>.</>}
        back={<BackLink to={`/jd/${id}`} label="Back to job description" />}
      />

      {!approved ? (
        <GateCard id={id} />
      ) : !plan ? (
        <GeneratePanel id={id} jd={jd} />
      ) : (
        <PlanView id={id} plan={plan} />
      )}
    </div>
  );
}

function GateCard({ id }: { id: string }) {
  return (
    <div className="card relative flex flex-col items-center gap-4 overflow-hidden py-14 text-center">
      <div className="pointer-events-none absolute left-1/2 top-0 h-48 w-48 -translate-x-1/2 rounded-full bg-amber-500/[0.08] blur-3xl" />
      <div className="relative grid h-16 w-16 place-items-center rounded-2xl border border-white/10 bg-white/[0.04] text-amber-300">
        <AlertTriangle className="h-7 w-7" strokeWidth={1.75} />
      </div>
      <div className="relative">
        <h2 className="text-lg font-semibold text-white">Approve your skill map first</h2>
        <p className="mt-1 max-w-md text-sm text-slate-400">
          Your roadmap is built from the approved weighted skill map. Review and approve it, then
          come back to generate your plan.
        </p>
      </div>
      <Link to={`/jd/${id}`} className="btn-primary relative">
        Go to the skill map
        <ArrowRight className="h-4 w-4" strokeWidth={2.25} />
      </Link>
    </div>
  );
}

function GeneratePanel({ id, jd }: { id: string; jd: ReturnType<typeof useJobDescription>['data'] }) {
  const generate = useGeneratePlan(id);
  const today = new Date();
  const defaultInterview = jd?.interviewDate
    ? new Date(jd.interviewDate)
    : new Date(today.getTime() + 14 * 86_400_000);

  const [startDate, setStartDate] = useState(toDateInput(today));
  const [interviewDate, setInterviewDate] = useState(toDateInput(defaultInterview));
  const [dailyHours, setDailyHours] = useState(String(jd?.dailyHours ?? 2));
  const err = generate.isError ? toApiError(generate.error) : null;

  function submit() {
    const body: GeneratePlanBody = { startDate, interviewDate, dailyHours: Number(dailyHours) || 2 };
    generate.mutate(body);
  }

  if (generate.isPending) {
    return (
      <div className="card flex flex-col items-center gap-4 py-14 text-center">
        <span className="h-9 w-9 animate-spin rounded-full border-2 border-white/15 border-t-brand-400" />
        <div>
          <h3 className="font-semibold text-white">Building your roadmap…</h3>
          <p className="mt-1 text-sm text-slate-400">
            Breaking your skills into topics with AI and scheduling them across your days. On a
            local model this can take a minute.
          </p>
        </div>
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      className="card relative space-y-5 overflow-hidden"
    >
      <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-brand-500/[0.08] blur-3xl" />
      <div className="relative flex items-center gap-3">
        <div className="grid h-11 w-11 place-items-center rounded-xl border border-white/10 bg-white/[0.04] text-brand-400">
          <Sparkles className="h-5 w-5" strokeWidth={2} />
        </div>
        <div>
          <h2 className="font-semibold text-white">Generate your roadmap</h2>
          <p className="text-sm text-slate-400">
            We turn your approved skill map into topics and schedule them to your interview date.
          </p>
        </div>
      </div>

      <div className="relative grid gap-4 sm:grid-cols-3">
        <div>
          <label htmlFor="startDate" className="label">Start date</label>
          <input id="startDate" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="input" />
        </div>
        <div>
          <label htmlFor="interviewDate" className="label">Interview date</label>
          <input id="interviewDate" type="date" value={interviewDate} onChange={(e) => setInterviewDate(e.target.value)} className="input" />
        </div>
        <div>
          <label htmlFor="dailyHours" className="label">Hours / day</label>
          <input id="dailyHours" type="number" min="0.5" max="24" step="0.5" value={dailyHours} onChange={(e) => setDailyHours(e.target.value)} className="input" />
        </div>
      </div>

      {err ? (
        <Alert variant="error">
          <span className="font-mono text-xs opacity-80">[{err.code}]</span> {err.message}
        </Alert>
      ) : null}

      <div className="relative flex justify-end">
        <button onClick={submit} className="btn-primary">
          <Sparkles className="h-4 w-4" strokeWidth={2} />
          Build my roadmap
        </button>
      </div>
    </motion.div>
  );
}

function PlanView({ id, plan }: { id: string; plan: PreparationPlanView }) {
  const update = useUpdatePlan(id);
  const replan = useReplan(id);
  const generate = useGeneratePlan(id);
  const [editing, setEditing] = useState(false);

  const busy = update.isPending || replan.isPending || generate.isPending;
  const err =
    (update.isError && toApiError(update.error)) ||
    (replan.isError && toApiError(replan.error)) ||
    (generate.isError && toApiError(generate.error)) ||
    null;

  function regenerate() {
    if (
      window.confirm(
        'Regenerate topics from your skill map? This replaces the current topics and their learning content. Completed progress on removed topics is lost.',
      )
    ) {
      generate.mutate({ regenerateTopics: true });
    }
  }

  const countdown = daysUntil(plan.interviewDate);

  return (
    <div className="space-y-6">
      {err ? (
        <Alert variant="error">
          <span className="font-mono text-xs opacity-80">[{err.code}]</span> {err.message}
        </Alert>
      ) : null}

      {plan.overCapacity ? (
        <Alert variant="warning">
          This plan needs more study time than your {plan.dailyHours}h/day allows. Consider raising
          your hours or starting earlier — some days run long.
        </Alert>
      ) : null}

      {/* Overview */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        className="card relative overflow-hidden"
      >
        <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-brand-500/10 blur-3xl" />
        <div className="relative flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-5">
            <ProgressRing value={plan.stats.completionPct} label="done" />
            <div className="space-y-1">
              <p className="hud-label text-brand-300">{plan.totalDays}-day plan</p>
              <p className="text-sm text-slate-300">
                <span className="font-semibold text-white">{plan.stats.completed}</span> of{' '}
                <span className="font-semibold text-white">{plan.stats.totalTopics}</span> topics
                completed
              </p>
              <p className="flex items-center gap-1.5 text-sm text-slate-400">
                <CalendarClock className="h-4 w-4 text-brand-400" strokeWidth={2} />
                {countdown === 0 ? 'Interview is today' : `${countdown} day${countdown === 1 ? '' : 's'} until interview`}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button onClick={() => setEditing((v) => !v)} disabled={busy} className="btn-secondary px-3 py-1.5 text-xs">
              <Settings2 className="h-3.5 w-3.5" strokeWidth={2} />
              Edit dates
            </button>
            <button onClick={() => replan.mutate()} disabled={busy} className="btn-secondary px-3 py-1.5 text-xs" title="Redistribute remaining topics from today">
              <RefreshCw className="h-3.5 w-3.5" strokeWidth={2} />
              {replan.isPending ? 'Replanning…' : 'Re-plan from today'}
            </button>
            <button onClick={regenerate} disabled={busy} className="btn-ghost px-3 py-1.5 text-xs">
              Regenerate topics
            </button>
          </div>
        </div>

        {editing ? <EditDates id={id} plan={plan} onDone={() => setEditing(false)} /> : null}
      </motion.div>

      {/* Timeline */}
      <div className="space-y-4">
        {plan.days.map((day, i) => (
          <DayCard key={day.id} day={day} index={i} />
        ))}
      </div>
    </div>
  );
}

function EditDates({ id, plan, onDone }: { id: string; plan: PreparationPlanView; onDone: () => void }) {
  const update = useUpdatePlan(id);
  const [startDate, setStartDate] = useState(toDateInput(new Date(plan.startDate)));
  const [interviewDate, setInterviewDate] = useState(toDateInput(new Date(plan.interviewDate)));
  const [dailyHours, setDailyHours] = useState(String(plan.dailyHours));

  async function save() {
    await update.mutateAsync({ startDate, interviewDate, dailyHours: Number(dailyHours) || plan.dailyHours });
    onDone();
  }

  return (
    <motion.div
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: 'auto' }}
      className="relative mt-5 border-t border-white/10 pt-5"
    >
      <p className="mb-3 text-xs text-slate-500">
        Changing the dates reschedules your topics. Completed progress is kept.
      </p>
      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <label htmlFor="e-start" className="label">Start date</label>
          <input id="e-start" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="input" />
        </div>
        <div>
          <label htmlFor="e-interview" className="label">Interview date</label>
          <input id="e-interview" type="date" value={interviewDate} onChange={(e) => setInterviewDate(e.target.value)} className="input" />
        </div>
        <div>
          <label htmlFor="e-hours" className="label">Hours / day</label>
          <input id="e-hours" type="number" min="0.5" max="24" step="0.5" value={dailyHours} onChange={(e) => setDailyHours(e.target.value)} className="input" />
        </div>
      </div>
      <div className="mt-4 flex justify-end gap-2">
        <button onClick={onDone} className="btn-ghost px-3 py-1.5 text-xs">Cancel</button>
        <button onClick={save} disabled={update.isPending} className="btn-primary px-3 py-1.5 text-xs">
          {update.isPending ? 'Rescheduling…' : 'Save & reschedule'}
        </button>
      </div>
    </motion.div>
  );
}

function DayCard({ day, index }: { day: PreparationDayView; index: number }) {
  const today = isSameDay(day.date, new Date());
  const empty = day.topics.length === 0;
  const buffer = day.isBuffer;

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.1 }}
      transition={{ duration: 0.35, delay: Math.min(index * 0.02, 0.2) }}
      className={`card relative overflow-hidden ${today ? 'border-brand-400/50' : buffer ? 'border-dashed border-white/15 bg-white/[0.02]' : ''}`}
    >
      {today ? <div className="absolute inset-y-0 left-0 w-1 bg-brand-gradient" /> : null}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className={`grid h-10 w-10 place-items-center rounded-xl border text-sm font-bold ${today ? 'border-brand-400/40 bg-brand-500/15 text-brand-300' : buffer ? 'border-white/10 bg-white/[0.03] text-slate-400' : 'border-white/10 bg-white/[0.04] text-slate-300'}`}>
            {buffer ? <Coffee className="h-4 w-4" strokeWidth={2} /> : day.dayNumber}
          </div>
          <div>
            <p className="flex items-center gap-2 font-semibold text-white">
              {formatDay(day.date)}
              {today ? <span className="hud-label text-brand-300">Today</span> : null}
              {buffer ? <span className="hud-label text-slate-400">Buffer</span> : null}
            </p>
            {!buffer && day.focusSummary ? (
              <p className="text-xs text-slate-500">{day.focusSummary}</p>
            ) : null}
          </div>
        </div>
        {!empty ? (
          <span className="flex items-center gap-1.5 text-xs text-slate-500">
            <Clock className="h-3.5 w-3.5" strokeWidth={2} />
            {formatMinutes(day.totalMinutes)}
          </span>
        ) : null}
      </div>

      {buffer ? (
        <p className="mt-3 text-sm text-slate-400">
          Reserved to review weak spots, retake assessments, or rest before the interview.
        </p>
      ) : empty ? (
        <p className="mt-3 text-sm text-slate-500">No topics scheduled on this day.</p>
      ) : (
        <ul className="mt-4 space-y-2">
          {day.topics.map((t) => (
            <li key={t.topicId}>
              <Link
                to={`/topics/${t.topicId}`}
                className="group flex items-center justify-between gap-3 rounded-lg border border-white/10 bg-white/[0.02] px-3 py-2.5 transition-colors hover:border-brand-400/40 hover:bg-white/[0.04]"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <Layers className="h-4 w-4 shrink-0 text-slate-500" strokeWidth={2} />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-100 group-hover:text-white">{t.name}</p>
                    <p className="truncate text-xs text-slate-500">{t.skillName} · {formatMinutes(t.estimatedMinutes)}</p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <DifficultyBadge difficulty={t.difficulty} />
                  <PriorityBadge priority={t.priority} />
                  <TopicStatusBadge status={t.status} />
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </motion.div>
  );
}

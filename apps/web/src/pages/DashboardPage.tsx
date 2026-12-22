import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  LayoutDashboard,
  FileText,
  Upload,
  Map as MapIcon,
  GraduationCap,
  ArrowRight,
  Trophy,
  Target,
  CheckCircle2,
  CalendarClock,
  Lightbulb,
  TrendingUp,
  type LucideIcon,
} from 'lucide-react';
import { useProfile } from '@/features/auth/useProfile';
import { useDashboard } from '@/features/dashboard/useDashboard';
import {
  ScoreTrendChart,
  SkillCompletionChart,
  TopicStatusBar,
  type ScorePoint,
  type StatusSlice,
} from '@/features/dashboard/charts';
import { PageHeader } from '@/components/PageHeader';
import { StatTile } from '@/components/StatTile';
import { Spinner } from '@/components/Spinner';
import { Alert } from '@/components/Alert';
import { Reveal } from '@/components/Reveal';
import { ProgressRing } from '@/features/prep/ProgressRing';
import { fadeUp, stagger } from '@/lib/animations';
import { toApiError } from '@/lib/api';

/**
 * Mission control. Every number here is aggregated server-side (`GET /api/dashboard`)
 * from the user's own persisted data — this page only renders it, never computes
 * or invents a metric. Users with no topics yet get a clear get-started track
 * instead of empty charts.
 */
export function DashboardPage() {
  const { data: profile } = useProfile();
  const { data, isLoading, isError, error, refetch, isFetching } = useDashboard();
  const apiErr = isError ? toApiError(error) : null;

  const firstName = profile?.fullName?.trim().split(/\s+/)[0];
  const hasData = (data?.overview.totalTopics ?? 0) > 0 || (data?.overview.jobDescriptions ?? 0) > 0;

  return (
    <div className="space-y-10">
      <PageHeader
        kicker="Mission control"
        icon={LayoutDashboard}
        title={<>Welcome back{firstName ? `, ${firstName}` : ''}</>}
        subtitle="Your readiness at a glance — progress, skills, and assessment performance, all saved to your account."
        action={
          <Link to="/jd/new" className="btn-primary">
            <Upload className="h-4 w-4" strokeWidth={2.25} />
            Upload a JD
          </Link>
        }
      />

      {isError ? (
        <Alert variant="error">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <span>
              We couldn&apos;t load your dashboard.{' '}
              <span className="font-mono text-xs opacity-80">
                [{apiErr?.code}] {apiErr?.message}
              </span>
            </span>
            <button
              onClick={() => refetch()}
              disabled={isFetching}
              className="btn-secondary shrink-0 px-3 py-1.5 text-xs"
            >
              {isFetching ? 'Retrying…' : 'Retry'}
            </button>
          </div>
        </Alert>
      ) : null}

      {isLoading ? (
        <div className="card">
          <Spinner label="Loading your dashboard…" />
        </div>
      ) : !data ? null : !hasData ? (
        <GetStartedTrack />
      ) : (
        <DashboardContent data={data} />
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Populated dashboard
// ---------------------------------------------------------------------------

function DashboardContent({ data }: { data: NonNullable<ReturnType<typeof useDashboard>['data']> }) {
  const { overview, skills, roadmaps, assessmentStats, assessmentHistory, recommendations } = data;

  const statusSlices: StatusSlice[] = [
    { status: 'COMPLETED', value: overview.completed },
    { status: 'IN_PROGRESS', value: overview.inProgress },
    { status: 'NEEDS_REVISION', value: overview.needsRevision },
    { status: 'NOT_STARTED', value: overview.notStarted },
  ];

  const scorePoints: ScorePoint[] = assessmentHistory.map((h, i) => ({
    index: i + 1,
    label: `#${i + 1}`,
    topicName: h.topicName,
    score: h.score,
    passed: h.passed,
  }));

  return (
    <div className="space-y-10">
      {/* Readiness hero + headline stats */}
      <motion.section
        variants={stagger(0.07)}
        initial="hidden"
        animate="show"
        className="grid gap-4 lg:grid-cols-[auto_1fr]"
      >
        <motion.div variants={fadeUp} className="card relative flex items-center gap-5 overflow-hidden">
          <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-brand-500/10 blur-3xl" />
          <ProgressRing value={overview.readinessPct} size={112} stroke={10} label="Ready" />
          <div className="relative">
            <h2 className="hud-label text-slate-400">Interview readiness</h2>
            <p className="mt-1 max-w-[16rem] text-sm text-slate-400">
              {overview.readinessPct >= 85
                ? "You're interview-ready. Keep your edge sharp."
                : overview.readinessPct >= 40
                  ? 'Solid momentum — keep completing topics and passing assessments.'
                  : 'Early days. Work through your roadmap to build proof.'}
            </p>
          </div>
        </motion.div>

        <div className="grid gap-4 sm:grid-cols-2">
          <StatTile
            icon={CheckCircle2}
            label="Topics proven"
            value={`${overview.completed}/${overview.totalTopics}`}
            hint={`${overview.completionPct}% of your roadmap complete`}
            muted={overview.completed === 0}
          />
          <StatTile
            icon={Trophy}
            label="Best score"
            value={assessmentStats.bestScore === null ? '—' : `${assessmentStats.bestScore}%`}
            hint={
              assessmentStats.totalAttempts === 0
                ? 'No assessments taken yet'
                : `${assessmentStats.passed}/${assessmentStats.totalAttempts} attempts passed`
            }
            muted={assessmentStats.bestScore === null}
          />
          <StatTile
            icon={Target}
            label="Average score"
            value={assessmentStats.averageScore === null ? '—' : `${assessmentStats.averageScore}%`}
            hint={`Pass rate ${assessmentStats.passRate}%`}
            muted={assessmentStats.averageScore === null}
          />
          <StatTile
            icon={FileText}
            label="Roles"
            value={overview.jobDescriptions}
            hint={`${overview.approvedRoles} with an approved skill map`}
            muted={overview.jobDescriptions === 0}
          />
        </div>
      </motion.section>

      {/* Topic status breakdown */}
      <section>
        <SectionTitle icon={LayoutDashboard} title="Topic progress" hint={`${overview.totalTopics} topics across your roles`} />
        <div className="card mt-4">
          <TopicStatusBar data={statusSlices} total={overview.totalTopics} />
        </div>
      </section>

      {/* Skills + score trend */}
      <section className="grid gap-4 lg:grid-cols-2">
        <div>
          <SectionTitle icon={GraduationCap} title="Skill completion" hint="Weakest areas first" />
          <div className="card mt-4">
            {skills.length > 0 ? (
              <SkillCompletionChart
                data={skills.slice(0, 8).map((s) => ({ name: s.name, completionPct: s.completionPct }))}
              />
            ) : (
              <EmptyNote>No skills yet — approve a skill map to populate this.</EmptyNote>
            )}
          </div>
        </div>
        <div>
          <SectionTitle icon={TrendingUp} title="Assessment scores" hint="Every submitted attempt, oldest to newest" />
          <div className="card mt-4">
            {scorePoints.length > 0 ? (
              <ScoreTrendChart data={scorePoints} />
            ) : (
              <EmptyNote>No assessments taken yet. Pass one to start your trend.</EmptyNote>
            )}
          </div>
        </div>
      </section>

      {/* Roadmaps + recommendations */}
      <section className="grid gap-4 lg:grid-cols-2">
        <div>
          <SectionTitle icon={MapIcon} title="Your roadmaps" hint="Countdown to each interview" />
          <div className="mt-4 space-y-3">
            {roadmaps.length > 0 ? (
              roadmaps.map((r) => (
                <Link
                  key={r.jobDescriptionId}
                  to={`/jd/${r.jobDescriptionId}/roadmap`}
                  className="card group flex items-center gap-4 transition-colors hover:border-brand-400/40"
                >
                  <ProgressRing value={r.completionPct} size={64} stroke={7} />
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate font-semibold text-white group-hover:text-brand-300">
                      {r.jobTitle || 'Untitled role'}
                    </h3>
                    <p className="text-sm text-slate-400">
                      {r.completed}/{r.totalTopics} topics · {r.completionPct}% done
                    </p>
                  </div>
                  <DaysRemaining days={r.daysRemaining} />
                </Link>
              ))
            ) : (
              <div className="card">
                <EmptyNote>
                  No roadmaps yet.{' '}
                  <Link to="/roadmap" className="text-brand-400 hover:text-brand-300">
                    Build one
                  </Link>{' '}
                  from an approved role.
                </EmptyNote>
              </div>
            )}
          </div>
        </div>

        <div>
          <SectionTitle icon={Lightbulb} title="Recommended revision" hint="From questions you missed" />
          <div className="mt-4 space-y-3">
            {recommendations.length > 0 ? (
              recommendations.map((rec) => (
                <div key={rec.id} className="card">
                  <div className="flex items-start gap-3">
                    <div className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-amber-500/30 bg-amber-500/10 text-amber-300">
                      <Lightbulb className="h-4 w-4" strokeWidth={2} />
                    </div>
                    <div className="min-w-0">
                      <p className="font-medium text-slate-100">{rec.reason}</p>
                      {rec.content ? (
                        <p className="mt-1 line-clamp-2 text-sm text-slate-400">{rec.content}</p>
                      ) : null}
                      {rec.topicId ? (
                        <Link
                          to={`/topics/${rec.topicId}`}
                          className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-brand-400 transition-colors hover:text-brand-300"
                        >
                          Revisit {rec.topicName ?? 'topic'}
                          <ArrowRight className="h-3 w-3" strokeWidth={2.25} />
                        </Link>
                      ) : null}
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <div className="card">
                <EmptyNote>Nothing flagged — pass an assessment and any gaps show up here.</EmptyNote>
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}

function DaysRemaining({ days }: { days: number | null }) {
  if (days === null) {
    return <span className="shrink-0 text-xs text-slate-500">No date set</span>;
  }
  const overdue = days < 0;
  return (
    <div className={`shrink-0 text-right ${overdue ? 'text-red-300' : days <= 7 ? 'text-amber-300' : 'text-slate-300'}`}>
      <div className="flex items-center gap-1 text-lg font-bold tabular-nums">
        <CalendarClock className="h-4 w-4" strokeWidth={2} />
        {overdue ? 'Past' : days}
      </div>
      <p className="text-[10px] uppercase tracking-wide text-slate-500">
        {overdue ? 'interview' : days === 1 ? 'day left' : 'days left'}
      </p>
    </div>
  );
}

function SectionTitle({ icon: Icon, title, hint }: { icon: LucideIcon; title: string; hint?: string }) {
  return (
    <Reveal>
      <div className="flex items-end justify-between gap-3">
        <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-white">
          <Icon className="h-4 w-4 text-brand-400" strokeWidth={2} />
          {title}
        </h2>
        {hint ? <span className="text-xs text-slate-500">{hint}</span> : null}
      </div>
    </Reveal>
  );
}

function EmptyNote({ children }: { children: React.ReactNode }) {
  return <p className="py-6 text-center text-sm text-slate-500">{children}</p>;
}

// ---------------------------------------------------------------------------
// Get-started track (no data yet)
// ---------------------------------------------------------------------------

function GetStartedTrack() {
  return (
    <section>
      <Reveal>
        <h2 className="hud-label mb-4 text-slate-400">Get started</h2>
      </Reveal>
      <motion.div
        variants={stagger(0.1)}
        initial="hidden"
        animate="show"
        className="grid gap-4 sm:grid-cols-3"
      >
        <NextStep
          n={1}
          icon={Upload}
          to="/jd/new"
          title="Upload a job description"
          body="We analyze it into a weighted skill map you can review and approve."
        />
        <NextStep
          n={2}
          icon={MapIcon}
          to="/roadmap"
          title="Generate your roadmap"
          body="A day-by-day plan tuned to your interview date and hours."
        />
        <NextStep
          n={3}
          icon={GraduationCap}
          to="/assessments"
          title="Study & prove mastery"
          body="Learn each topic, then pass the assessment to prove you're ready."
        />
      </motion.div>
      <p className="mt-5 text-sm text-slate-500">
        Your dashboard fills with live progress and analytics as soon as you build your first roadmap.
      </p>
    </section>
  );
}

function NextStep({
  n,
  icon: Icon,
  title,
  body,
  to,
}: {
  n: number;
  icon: LucideIcon;
  title: string;
  body: string;
  to: string;
}) {
  return (
    <Link to={to} className="block h-full">
      <motion.div
        variants={fadeUp}
        whileHover={{ y: -6 }}
        transition={{ type: 'spring', stiffness: 300, damping: 20 }}
        className="card group relative h-full overflow-hidden"
      >
        <div className="pointer-events-none absolute -right-12 -top-12 h-32 w-32 rounded-full bg-brand-500/[0.07] blur-3xl opacity-0 transition-opacity duration-500 group-hover:opacity-100" />
        <div className="flex items-center gap-3">
          <div className="grid h-11 w-11 place-items-center rounded-xl border border-white/10 bg-white/[0.04] text-brand-400 transition-colors group-hover:border-brand-400/40 group-hover:bg-brand-500/15">
            <Icon className="h-5 w-5" strokeWidth={2} />
          </div>
          <span className="font-display text-xs font-bold uppercase tracking-[0.2em] text-slate-600">
            Step {n}
          </span>
        </div>
        <h3 className="mt-4 font-semibold text-white">{title}</h3>
        <p className="mt-2 text-sm text-slate-400">{body}</p>
        <span className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-brand-400 transition-colors group-hover:text-brand-300">
          Start now
          <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" strokeWidth={2.25} />
        </span>
      </motion.div>
    </Link>
  );
}

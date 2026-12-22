import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Sparkles,
  ClipboardCheck,
  Trophy,
  RotateCcw,
  CheckCircle2,
  XCircle,
  Flag,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  ShieldAlert,
  Lightbulb,
  History,
} from 'lucide-react';
import type {
  AssessmentView,
  AttemptView,
  AttemptResultView,
  QuestionResultView,
  SubmitAttemptInput,
} from '@rivaro/shared';
import {
  useAssessment,
  useGenerateAssessment,
  useStartAttempt,
  useAttempt,
  useSaveAnswers,
  useSubmitAttempt,
} from '@/features/assessment/useAssessment';
import { useTopic } from '@/features/prep/usePrep';
import { DifficultyBadge } from '@/features/prep/prepBadges';
import { formatDay } from '@/features/prep/format';
import { ProgressRing } from '@/features/prep/ProgressRing';
import { PageHeader } from '@/components/PageHeader';
import { BackLink } from '@/components/BackLink';
import { Spinner } from '@/components/Spinner';
import { Alert } from '@/components/Alert';
import { toApiError } from '@/lib/api';

export function AssessmentPage() {
  const { topicId = '' } = useParams<{ topicId: string }>();
  const { data: topic } = useTopic(topicId);
  const { data: assessment, isLoading } = useAssessment(topicId);
  const [attemptId, setAttemptId] = useState<string | null>(null);

  const topicName = topic?.name ?? 'this topic';

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="Assessment"
        icon={ClipboardCheck}
        title={<>Prove you know {topicName}</>}
        subtitle="A scored multiple-choice test. Pass to mark this topic ready."
        back={<BackLink to={`/topics/${topicId}`} label="Back to topic" />}
      />

      {attemptId ? (
        <QuizRunner attemptId={attemptId} onExit={() => setAttemptId(null)} />
      ) : isLoading ? (
        <div className="card">
          <Spinner label="Loading assessment…" />
        </div>
      ) : !assessment ? (
        <GeneratePanel topicId={topicId} />
      ) : (
        <AssessmentOverview
          topicId={topicId}
          assessment={assessment}
          onStart={(id) => setAttemptId(id)}
        />
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Generate
// ---------------------------------------------------------------------------

function GeneratePanel({ topicId }: { topicId: string }) {
  const generate = useGenerateAssessment(topicId);
  const [count, setCount] = useState('12');
  const err = generate.isError ? toApiError(generate.error) : null;

  if (generate.isPending) {
    return (
      <div className="card flex flex-col items-center gap-4 py-14 text-center">
        <span className="h-9 w-9 animate-spin rounded-full border-2 border-white/15 border-t-brand-400" />
        <div>
          <h3 className="font-semibold text-white">Writing your assessment…</h3>
          <p className="mt-1 text-sm text-slate-400">
            Generating multiple-choice questions across difficulty levels. On a local model this
            can take a minute.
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
          <h2 className="font-semibold text-white">Generate your assessment</h2>
          <p className="text-sm text-slate-400">
            Fresh questions tailored to this topic, with a mix of easy, medium and hard.
          </p>
        </div>
      </div>

      <div className="relative flex flex-wrap items-end gap-4">
        <div className="w-32">
          <label htmlFor="qcount" className="label">Questions</label>
          <input
            id="qcount"
            type="number"
            min="5"
            max="20"
            value={count}
            onChange={(e) => setCount(e.target.value)}
            className="input"
          />
        </div>
        <button
          onClick={() => generate.mutate({ questionCount: Number(count) || 12 })}
          className="btn-primary"
        >
          <Sparkles className="h-4 w-4" strokeWidth={2} />
          Generate assessment
        </button>
      </div>

      {err ? (
        <Alert variant="error">
          <span className="font-mono text-xs opacity-80">[{err.code}]</span> {err.message}
        </Alert>
      ) : null}
    </motion.div>
  );
}

// ---------------------------------------------------------------------------
// Overview + history
// ---------------------------------------------------------------------------

function AssessmentOverview({
  topicId,
  assessment,
  onStart,
}: {
  topicId: string;
  assessment: AssessmentView;
  onStart: (attemptId: string) => void;
}) {
  const start = useStartAttempt(topicId);
  const generate = useGenerateAssessment(topicId);
  const busy = start.isPending || generate.isPending;
  const err =
    (start.isError && toApiError(start.error)) ||
    (generate.isError && toApiError(generate.error)) ||
    null;

  async function begin() {
    const attempt = await start.mutateAsync();
    onStart(attempt.id);
  }

  function regenerate() {
    if (
      window.confirm(
        'Generate a fresh set of questions? This replaces the current questions and clears your attempt history for this assessment.',
      )
    ) {
      generate.mutate({ regenerate: true });
    }
  }

  const resumable = Boolean(assessment.activeAttemptId);
  const submitted = assessment.attempts.filter((a) => a.status === 'SUBMITTED');

  return (
    <div className="space-y-6">
      {err ? (
        <Alert variant="error">
          <span className="font-mono text-xs opacity-80">[{err.code}]</span> {err.message}
        </Alert>
      ) : null}

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        className="card relative overflow-hidden"
      >
        <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-brand-500/10 blur-3xl" />
        <div className="relative flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-5">
            {assessment.bestScore !== null ? (
              <ProgressRing value={assessment.bestScore} label="best" />
            ) : (
              <div className="grid h-[88px] w-[88px] place-items-center rounded-full border border-white/10 bg-white/[0.03] text-slate-500">
                <ClipboardCheck className="h-8 w-8" strokeWidth={1.5} />
              </div>
            )}
            <div className="space-y-1.5">
              <div className="flex items-center gap-2">
                <p className="hud-label text-brand-300">
                  {assessment.questionTotal} questions · pass {assessment.passThreshold}%
                </p>
                {assessment.passed ? (
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/40 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-300">
                    <Trophy className="h-3 w-3" strokeWidth={2.25} /> Passed
                  </span>
                ) : null}
              </div>
              <p className="text-sm text-slate-300">
                {submitted.length === 0
                  ? 'You haven’t taken this assessment yet.'
                  : `You’ve taken it ${submitted.length} time${submitted.length === 1 ? '' : 's'}.`}
              </p>
              <p className="text-xs text-slate-500">
                Scored on the server. Core (hard) concepts must be answered correctly to pass.
              </p>
            </div>
          </div>
          <div className="flex flex-col gap-2">
            <button onClick={begin} disabled={busy} className="btn-primary">
              <ClipboardCheck className="h-4 w-4" strokeWidth={2} />
              {start.isPending
                ? 'Preparing…'
                : resumable
                  ? 'Resume attempt'
                  : submitted.length > 0
                    ? 'Retake assessment'
                    : 'Start assessment'}
            </button>
            <button
              onClick={regenerate}
              disabled={busy}
              className="btn-ghost px-3 py-1.5 text-xs"
            >
              {generate.isPending ? 'Regenerating…' : 'New questions'}
            </button>
          </div>
        </div>
      </motion.div>

      {submitted.length > 0 ? (
        <div className="card">
          <h3 className="hud-label mb-4 flex items-center gap-1.5 text-slate-400">
            <History className="h-3.5 w-3.5" strokeWidth={2} /> Attempt history
          </h3>
          <ul className="space-y-2">
            {[...submitted].reverse().map((a) => (
              <li
                key={a.id}
                className="flex items-center justify-between rounded-lg border border-white/10 bg-white/[0.02] px-3 py-2.5"
              >
                <div className="flex items-center gap-3">
                  <span className="grid h-8 w-8 place-items-center rounded-lg border border-white/10 bg-white/[0.04] text-xs font-bold text-slate-300">
                    #{a.attemptNumber}
                  </span>
                  <div>
                    <p className="text-sm font-medium text-white">
                      {a.correctCount}/{a.totalQuestions} correct · {a.score}%
                    </p>
                    {a.submittedAt ? (
                      <p className="text-xs text-slate-500">{formatDay(a.submittedAt)}</p>
                    ) : null}
                  </div>
                </div>
                {a.passed ? (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-300">
                    <CheckCircle2 className="h-4 w-4" strokeWidth={2} /> Passed
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-400">
                    <XCircle className="h-4 w-4" strokeWidth={2} /> Not yet
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Quiz runner
// ---------------------------------------------------------------------------

function QuizRunner({ attemptId, onExit }: { attemptId: string; onExit: () => void }) {
  const { data, isLoading, isError, error } = useAttempt(attemptId);

  if (isLoading) {
    return (
      <div className="card">
        <Spinner label="Loading your attempt…" />
      </div>
    );
  }
  if (isError || !data) {
    const apiErr = toApiError(error);
    return (
      <Alert variant="error">
        <span className="font-mono text-xs opacity-80">[{apiErr.code}]</span> {apiErr.message}
      </Alert>
    );
  }
  if (data.result) return <Results result={data.result} onExit={onExit} />;
  if (data.attempt) return <ActiveQuiz attempt={data.attempt} onExit={onExit} />;
  return null;
}

function ActiveQuiz({ attempt, onExit }: { attempt: AttemptView; onExit: () => void }) {
  const save = useSaveAnswers(attempt.id);
  const submit = useSubmitAttempt(attempt.id);
  const [result, setResult] = useState<AttemptResultView | null>(null);
  const [current, setCurrent] = useState(0);
  const [selections, setSelections] = useState<Record<string, string | null>>(() => {
    const init: Record<string, string | null> = {};
    for (const a of attempt.answers) init[a.questionId] = a.selectedOptionId;
    return init;
  });
  const [marked, setMarked] = useState<Set<string>>(
    () => new Set(attempt.answers.filter((a) => a.markedForReview).map((a) => a.questionId)),
  );

  if (result) return <Results result={result} onExit={onExit} />;

  const questions = attempt.questions;
  const q = questions[current];
  if (!q) return null;
  // Capture as a primitive so the deferred handlers/closures below keep a
  // non-optional type (TS widens control-flow narrowing inside closures).
  const qId = q.id;

  const answeredCount = questions.filter((qq) => selections[qq.id]).length;

  function buildPayload(): SubmitAttemptInput {
    return {
      answers: questions.map((qq) => ({
        questionId: qq.id,
        selectedOptionId: selections[qq.id] ?? null,
        markedForReview: marked.has(qq.id),
      })),
    };
  }

  function persist() {
    save.mutate(buildPayload());
  }

  function goTo(idx: number) {
    persist();
    setCurrent(Math.max(0, Math.min(questions.length - 1, idx)));
  }

  function select(optionId: string) {
    setSelections((prev) => ({ ...prev, [qId]: optionId }));
  }

  function toggleReview() {
    setMarked((prev) => {
      const next = new Set(prev);
      if (next.has(qId)) next.delete(qId);
      else next.add(qId);
      return next;
    });
  }

  async function onSubmit() {
    const unanswered = questions.length - answeredCount;
    if (
      unanswered > 0 &&
      !window.confirm(
        `${unanswered} question${unanswered === 1 ? '' : 's'} still unanswered. Submit anyway? Unanswered questions are marked wrong.`,
      )
    ) {
      return;
    }
    const scored = await submit.mutateAsync(buildPayload());
    setResult(scored);
  }

  const submitErr = submit.isError ? toApiError(submit.error) : null;

  return (
    <div className="space-y-5">
      {/* Progress + palette */}
      <div className="card">
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm text-slate-300">
            Question <span className="font-semibold text-white">{current + 1}</span> of{' '}
            {questions.length}
          </p>
          <p className="text-xs text-slate-500">
            {answeredCount}/{questions.length} answered
          </p>
        </div>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {questions.map((qq, i) => {
            const isCurrent = i === current;
            const isAnswered = Boolean(selections[qq.id]);
            const isMarked = marked.has(qq.id);
            return (
              <button
                key={qq.id}
                onClick={() => goTo(i)}
                className={`relative grid h-8 w-8 place-items-center rounded-md border text-xs font-semibold transition ${
                  isCurrent
                    ? 'border-brand-400/60 bg-brand-500/20 text-white'
                    : isAnswered
                      ? 'border-brand-400/30 bg-brand-500/10 text-brand-200'
                      : 'border-white/10 bg-white/[0.03] text-slate-400 hover:border-white/20'
                }`}
              >
                {i + 1}
                {isMarked ? (
                  <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-amber-400" />
                ) : null}
              </button>
            );
          })}
        </div>
      </div>

      {/* Question */}
      <motion.div
        key={q.id}
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25 }}
        className="card space-y-5"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <DifficultyBadge difficulty={q.difficulty} />
            {q.relatedTopic ? (
              <span className="text-xs text-slate-500">{q.relatedTopic}</span>
            ) : null}
          </div>
          <button
            onClick={toggleReview}
            className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs transition ${
              marked.has(q.id)
                ? 'border-amber-500/40 bg-amber-500/10 text-amber-300'
                : 'border-white/10 bg-white/[0.03] text-slate-400 hover:text-slate-200'
            }`}
          >
            <Flag className="h-3.5 w-3.5" strokeWidth={2} />
            {marked.has(q.id) ? 'Marked' : 'Mark'}
          </button>
        </div>

        <p className="text-lg font-medium leading-relaxed text-white">{q.text}</p>

        <div className="space-y-2.5">
          {q.options.map((o) => {
            const selected = selections[q.id] === o.id;
            return (
              <button
                key={o.id}
                onClick={() => select(o.id)}
                className={`flex w-full items-center gap-3 rounded-xl border px-4 py-3 text-left transition ${
                  selected
                    ? 'border-brand-400/60 bg-brand-500/10'
                    : 'border-white/10 bg-white/[0.02] hover:border-white/25 hover:bg-white/[0.04]'
                }`}
              >
                <span
                  className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg border text-xs font-bold ${
                    selected
                      ? 'border-brand-400/60 bg-brand-500/20 text-brand-200'
                      : 'border-white/15 bg-white/[0.04] text-slate-400'
                  }`}
                >
                  {o.label}
                </span>
                <span className={`text-sm ${selected ? 'text-white' : 'text-slate-300'}`}>
                  {o.text}
                </span>
              </button>
            );
          })}
        </div>
      </motion.div>

      {submitErr ? (
        <Alert variant="error">
          <span className="font-mono text-xs opacity-80">[{submitErr.code}]</span> {submitErr.message}
        </Alert>
      ) : null}

      {/* Nav */}
      <div className="card sticky bottom-4 flex items-center justify-between gap-3">
        <button
          onClick={() => goTo(current - 1)}
          disabled={current === 0}
          className="btn-ghost px-3 py-2 text-xs disabled:opacity-40"
        >
          <ChevronLeft className="h-4 w-4" strokeWidth={2} /> Previous
        </button>
        <div className="flex items-center gap-2">
          {current < questions.length - 1 ? (
            <button onClick={() => goTo(current + 1)} className="btn-secondary px-3 py-2 text-xs">
              Next <ChevronRight className="h-4 w-4" strokeWidth={2} />
            </button>
          ) : null}
          <button
            onClick={onSubmit}
            disabled={submit.isPending}
            className="btn-primary px-4 py-2 text-xs"
          >
            <ClipboardCheck className="h-4 w-4" strokeWidth={2} />
            {submit.isPending ? 'Scoring…' : 'Submit for scoring'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Results
// ---------------------------------------------------------------------------

function Results({ result, onExit }: { result: AttemptResultView; onExit: () => void }) {
  const navigate = useNavigate();
  return (
    <div className="space-y-6">
      {/* Verdict */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        className={`card relative overflow-hidden ${
          result.passed ? 'border-emerald-500/30' : 'border-amber-500/30'
        }`}
      >
        <div
          className={`pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full blur-3xl ${
            result.passed ? 'bg-emerald-500/10' : 'bg-amber-500/10'
          }`}
        />
        <div className="relative flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-5">
            <ProgressRing value={result.score} label="score" />
            <div className="space-y-1.5">
              <h2
                className={`text-xl font-bold ${result.passed ? 'text-emerald-300' : 'text-amber-300'}`}
              >
                {result.passed ? 'Passed — you’re ready' : 'Not passed yet'}
              </h2>
              <p className="text-sm text-slate-300">
                {result.correctCount}/{result.totalQuestions} correct · pass mark{' '}
                {result.passThreshold}%
              </p>
              <p
                className={`flex items-center gap-1.5 text-xs ${
                  result.coreConceptsOk ? 'text-slate-400' : 'text-amber-300'
                }`}
              >
                {result.coreConceptsOk ? (
                  <ShieldCheck className="h-4 w-4" strokeWidth={2} />
                ) : (
                  <ShieldAlert className="h-4 w-4" strokeWidth={2} />
                )}
                Core concepts: {result.coreCorrect}/{result.coreTotal}
                {!result.coreConceptsOk && result.score >= result.passThreshold
                  ? ' — score met, but you must get the core (hard) questions right'
                  : ''}
              </p>
            </div>
          </div>
          <div className="flex flex-col gap-2">
            <button onClick={onExit} className="btn-primary">
              <RotateCcw className="h-4 w-4" strokeWidth={2} />
              {result.passed ? 'Back to assessment' : 'Try again'}
            </button>
            <button
              onClick={() => navigate(`/topics/${result.topicId}`)}
              className="btn-ghost px-3 py-1.5 text-xs"
            >
              Back to topic
            </button>
          </div>
        </div>
      </motion.div>

      {/* Targeted revision */}
      {result.recommendations.length > 0 ? (
        <div className="card">
          <h3 className="hud-label mb-3 flex items-center gap-1.5 text-amber-300">
            <Lightbulb className="h-3.5 w-3.5" strokeWidth={2} /> Revise these
          </h3>
          <ul className="space-y-1.5 text-sm text-slate-300">
            {result.recommendations.map((r) => (
              <li key={r.id} className="flex gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400" />
                {r.reason}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {/* Per-question review */}
      <div className="space-y-4">
        {result.questions.map((q, i) => (
          <QuestionReview key={q.id} question={q} index={i} />
        ))}
      </div>
    </div>
  );
}

function QuestionReview({ question, index }: { question: QuestionResultView; index: number }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.1 }}
      transition={{ duration: 0.3, delay: Math.min(index * 0.02, 0.2) }}
      className={`card space-y-4 ${question.correct ? '' : 'border-red-500/30'}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-slate-500">Q{index + 1}</span>
          <DifficultyBadge difficulty={question.difficulty} />
        </div>
        {question.correct ? (
          <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-300">
            <CheckCircle2 className="h-4 w-4" strokeWidth={2} /> Correct
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 text-xs font-medium text-red-300">
            <XCircle className="h-4 w-4" strokeWidth={2} /> Incorrect
          </span>
        )}
      </div>

      <p className="font-medium text-white">{question.text}</p>

      <div className="space-y-2">
        {question.options.map((o) => {
          const isSelected = o.id === question.selectedOptionId;
          const tone = o.isCorrect
            ? 'border-emerald-500/40 bg-emerald-500/10'
            : isSelected
              ? 'border-red-500/40 bg-red-500/10'
              : 'border-white/10 bg-white/[0.02]';
          return (
            <div key={o.id} className={`flex items-start gap-3 rounded-lg border px-3 py-2.5 ${tone}`}>
              <span className="grid h-6 w-6 shrink-0 place-items-center rounded-md border border-white/15 bg-white/[0.04] text-[11px] font-bold text-slate-300">
                {o.label}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm text-slate-200">
                  {o.text}
                  {o.isCorrect ? (
                    <span className="ml-2 text-[11px] font-medium text-emerald-300">correct</span>
                  ) : isSelected ? (
                    <span className="ml-2 text-[11px] font-medium text-red-300">your answer</span>
                  ) : null}
                </p>
                {o.rationale ? <p className="mt-0.5 text-xs text-slate-500">{o.rationale}</p> : null}
              </div>
            </div>
          );
        })}
      </div>

      <div className="rounded-lg border border-white/10 bg-white/[0.02] px-3 py-2.5">
        <p className="hud-label mb-1 text-brand-300">Why</p>
        <p className="text-sm leading-relaxed text-slate-300">{question.explanation}</p>
        {question.realWorldRelevance ? (
          <p className="mt-2 text-xs text-slate-500">
            <span className="font-medium text-slate-400">On the job:</span>{' '}
            {question.realWorldRelevance}
          </p>
        ) : null}
      </div>
    </motion.div>
  );
}

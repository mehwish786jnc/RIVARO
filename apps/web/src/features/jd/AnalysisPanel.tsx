import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Compass, Sparkles, Plus, X, RefreshCw, Pencil, Map } from 'lucide-react';
import type { EditSkillInput, JobDescriptionView, SkillPriority } from '@rivaro/shared';
import { useAnalyzeJD, useApproveAnalysis, useUpdateAnalysis } from '@/features/jd/useJD';
import { PriorityBadge } from '@/features/jd/badges';
import { Alert } from '@/components/Alert';
import { toApiError } from '@/lib/api';

const PRIORITIES: SkillPriority[] = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'];

const BAR_COLORS: Record<SkillPriority, string> = {
  CRITICAL: 'bg-red-400',
  HIGH: 'bg-amber-400',
  MEDIUM: 'bg-brand-400',
  LOW: 'bg-slate-400',
};

type Draft = {
  summary: string;
  skills: EditSkillInput[];
};

export function AnalysisPanel({ jd }: { jd: JobDescriptionView }) {
  const analyze = useAnalyzeJD(jd.id);
  const approve = useApproveAnalysis(jd.id);
  const update = useUpdateAnalysis(jd.id);

  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);

  const analysis = jd.analysis;
  const err =
    (analyze.isError && toApiError(analyze.error)) ||
    (approve.isError && toApiError(approve.error)) ||
    (update.isError && toApiError(update.error)) ||
    null;

  // ---- Not analyzed yet / failed / analyzing -----------------------------
  if (analyze.isPending || analysis?.status === 'PROCESSING') {
    return (
      <div className="card flex flex-col items-center gap-4 py-12 text-center">
        <span className="h-9 w-9 animate-spin rounded-full border-2 border-white/15 border-t-brand-400" />
        <div>
          <h3 className="font-semibold text-white">Analyzing the job description…</h3>
          <p className="mt-1 text-sm text-slate-400">
            Extracting skills and weighting them. On a local model this can take up to a minute.
          </p>
        </div>
      </div>
    );
  }

  if (!analysis || analysis.status === 'PENDING' || analysis.status === 'FAILED') {
    return (
      <div className="card relative flex flex-col items-center gap-4 overflow-hidden py-12 text-center">
        <div className="pointer-events-none absolute left-1/2 top-0 h-48 w-48 -translate-x-1/2 rounded-full bg-brand-500/[0.08] blur-3xl" />
        <div className="relative grid h-16 w-16 place-items-center rounded-2xl border border-white/10 bg-white/[0.04] text-brand-400">
          <Compass className="h-7 w-7" strokeWidth={1.75} />
        </div>
        <div className="relative">
          <h3 className="text-lg font-semibold text-white">
            {analysis?.status === 'FAILED' ? 'Analysis didn’t complete' : 'Build your skill map'}
          </h3>
          <p className="mt-1 max-w-md text-sm text-slate-400">
            {analysis?.status === 'FAILED'
              ? 'The AI analysis failed to finish. Check that your local model is running and try again.'
              : 'Run AI analysis to turn this role into a weighted set of skills you can prepare against.'}
          </p>
        </div>
        {err ? (
          <Alert variant="error">
            <span className="font-mono text-xs opacity-80">[{err.code}]</span> {err.message}
          </Alert>
        ) : null}
        <button onClick={() => analyze.mutate()} className="btn-primary relative">
          <Sparkles className="h-4 w-4" strokeWidth={2} />
          {analysis?.status === 'FAILED' ? 'Retry analysis' : 'Analyze with AI'}
        </button>
      </div>
    );
  }

  // ---- Completed analysis -------------------------------------------------
  const skills = editing && draft ? draft.skills : analysis.skills;
  const weightSum = Math.round(skills.reduce((s, k) => s + k.weight, 0));

  function startEditing() {
    setDraft({
      summary: analysis?.summary ?? '',
      skills: (analysis?.skills ?? []).map((s) => ({
        name: s.name,
        priority: s.priority,
        weight: s.weight,
        isExplicit: s.isExplicit,
        category: s.category,
      })),
    });
    setEditing(true);
  }

  function patchSkill(index: number, patch: Partial<EditSkillInput>) {
    setDraft((d) =>
      d ? { ...d, skills: d.skills.map((s, i) => (i === index ? { ...s, ...patch } : s)) } : d,
    );
  }

  function removeSkill(index: number) {
    setDraft((d) => (d ? { ...d, skills: d.skills.filter((_, i) => i !== index) } : d));
  }

  function addSkill() {
    setDraft((d) =>
      d
        ? {
            ...d,
            skills: [
              ...d.skills,
              { name: '', priority: 'MEDIUM', weight: 0, isExplicit: false, category: null },
            ],
          }
        : d,
    );
  }

  async function saveDraft() {
    if (!draft) return;
    const cleaned = draft.skills
      .map((s) => ({ ...s, name: s.name.trim() }))
      .filter((s) => s.name.length > 0);
    if (cleaned.length === 0) return;
    await update.mutateAsync({ summary: draft.summary.trim() || undefined, skills: cleaned });
    setEditing(false);
    setDraft(null);
  }

  return (
    <div className="space-y-6">
      {err ? (
        <Alert variant="error">
          <span className="font-mono text-xs opacity-80">[{err.code}]</span> {err.message}
        </Alert>
      ) : null}

      {/* Summary + actions */}
      <div className="card space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="hud-label text-slate-400">Role summary</h3>
            {analysis.jobTitle || analysis.experienceYears ? (
              <p className="mt-1 text-sm text-slate-500">
                {[analysis.jobTitle, analysis.experienceYears].filter(Boolean).join(' · ')}
              </p>
            ) : null}
          </div>
          <div className="flex items-center gap-2">
            {!editing ? (
              <>
                <button onClick={startEditing} className="btn-secondary px-3 py-1.5 text-xs">
                  <Pencil className="h-3.5 w-3.5" strokeWidth={2} />
                  Edit
                </button>
                <button
                  onClick={() => analyze.mutate()}
                  className="btn-ghost px-3 py-1.5 text-xs"
                  title="Discard this map and analyze again"
                >
                  <RefreshCw className="h-3.5 w-3.5" strokeWidth={2} />
                  Re-analyze
                </button>
              </>
            ) : null}
          </div>
        </div>

        {editing && draft ? (
          <textarea
            value={draft.summary}
            onChange={(e) => setDraft((d) => (d ? { ...d, summary: e.target.value } : d))}
            rows={4}
            className="input resize-y"
          />
        ) : (
          <p className="text-sm leading-relaxed text-slate-300">{analysis.summary}</p>
        )}
      </div>

      {/* Weighted skill map */}
      <div className="card space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="hud-label text-slate-400">
            Weighted skill map
          </h3>
          <span className={`text-xs ${weightSum === 100 ? 'text-slate-500' : 'text-amber-400'}`}>
            {skills.length} skills · {weightSum}%{weightSum !== 100 ? ' (normalized to 100 on save)' : ''}
          </span>
        </div>

        <ul className="space-y-3">
          <AnimatePresence initial={false}>
            {skills.map((skill, i) => (
              <motion.li
                key={editing ? `edit-${i}` : (analysis.skills[i]?.id ?? i)}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.2 }}
              >
                {editing && draft ? (
                  <div className="flex flex-wrap items-center gap-2 rounded-lg border border-white/10 bg-white/[0.03] p-2.5">
                    <input
                      value={skill.name}
                      onChange={(e) => patchSkill(i, { name: e.target.value })}
                      placeholder="Skill name"
                      className="input flex-1 py-1.5"
                    />
                    <select
                      value={skill.priority}
                      onChange={(e) => patchSkill(i, { priority: e.target.value as SkillPriority })}
                      className="input w-28 py-1.5"
                    >
                      {PRIORITIES.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="1"
                      value={skill.weight}
                      onChange={(e) => patchSkill(i, { weight: Number(e.target.value) || 0 })}
                      className="input w-20 py-1.5"
                    />
                    <button
                      onClick={() => removeSkill(i)}
                      className="grid h-8 w-8 place-items-center rounded-md text-slate-500 transition-colors hover:bg-red-500/10 hover:text-red-400"
                      title="Remove skill"
                    >
                      <X className="h-4 w-4" strokeWidth={2} />
                    </button>
                  </div>
                ) : (
                  <div>
                    <div className="mb-1 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-slate-100">{skill.name}</span>
                        <PriorityBadge priority={skill.priority} />
                        {!skill.isExplicit ? (
                          <span className="rounded bg-white/[0.06] px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-slate-400">
                            inferred
                          </span>
                        ) : null}
                        {skill.category ? (
                          <span className="text-xs text-slate-500">{skill.category}</span>
                        ) : null}
                      </div>
                      <span className="shrink-0 text-xs font-semibold text-slate-400">{skill.weight}%</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-white/[0.06]">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${Math.min(100, skill.weight)}%` }}
                        transition={{ duration: 0.5, ease: 'easeOut' }}
                        className={`h-full rounded-full ${BAR_COLORS[skill.priority]}`}
                      />
                    </div>
                  </div>
                )}
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>

        {editing ? (
          <div className="flex items-center justify-between pt-1">
            <button onClick={addSkill} className="btn-ghost px-3 py-1.5 text-xs">
              <Plus className="h-3.5 w-3.5" strokeWidth={2.5} />
              Add skill
            </button>
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  setEditing(false);
                  setDraft(null);
                }}
                className="btn-ghost px-3 py-1.5 text-xs"
              >
                Cancel
              </button>
              <button onClick={saveDraft} disabled={update.isPending} className="btn-primary px-3 py-1.5 text-xs">
                {update.isPending ? 'Saving…' : 'Save changes'}
              </button>
            </div>
          </div>
        ) : null}
      </div>

      {/* Supporting lists */}
      {(analysis.responsibilities.length > 0 ||
        analysis.competencies.length > 0 ||
        analysis.interviewTopics.length > 0) && (
        <div className="grid gap-4 sm:grid-cols-3">
          <ChipList title="Responsibilities" items={analysis.responsibilities} />
          <ChipList title="Competencies" items={analysis.competencies} />
          <ChipList title="Likely interview topics" items={analysis.interviewTopics} />
        </div>
      )}

      {/* Approve */}
      {!editing ? (
        <div className="card flex flex-col items-center justify-between gap-4 sm:flex-row">
          <div>
            <h3 className="font-semibold text-white">
              {analysis.approved ? 'Skill map approved' : 'Approve this skill map'}
            </h3>
            <p className="text-sm text-slate-400">
              {analysis.approved
                ? 'Your roadmap is built from these skills — generate your day-by-day plan next.'
                : 'Lock it in once it looks right — your roadmap is generated from the approved map.'}
            </p>
          </div>
          {analysis.approved ? (
            <Link to={`/jd/${jd.id}/roadmap`} className="btn-primary">
              <Map className="h-4 w-4" strokeWidth={2} />
              Go to roadmap
            </Link>
          ) : (
            <button
              onClick={() => approve.mutate()}
              disabled={approve.isPending}
              className="btn-primary"
            >
              {approve.isPending ? 'Approving…' : 'Approve skill map'}
            </button>
          )}
        </div>
      ) : null}
    </div>
  );
}

function ChipList({ title, items }: { title: string; items: string[] }) {
  if (items.length === 0) return null;
  return (
    <div className="card">
      <h4 className="hud-label mb-3 text-slate-400">{title}</h4>
      <ul className="flex flex-wrap gap-2">
        {items.map((item, i) => (
          <li
            key={`${title}-${i}`}
            className="rounded-md border border-white/10 bg-white/[0.04] px-2 py-1 text-xs text-slate-300"
          >
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}

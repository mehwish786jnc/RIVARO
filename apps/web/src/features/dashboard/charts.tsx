import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  Cell,
  LabelList,
} from 'recharts';
import type { TopicStatus } from '@rivaro/shared';
import { PASS_THRESHOLD } from '@rivaro/shared';

/**
 * Dashboard charts (Recharts). Every chart is fed data the API already computed
 * — these components only draw. Colours follow the design system: reserved
 * status colours for the topic-status breakdown (always paired with a text
 * label + count, never colour alone) and a single brand hue for data series.
 */

// Reserved status palette — distinct from any categorical series, each shipped
// with its label in the legend/axis so identity never rests on colour alone.
const STATUS_COLORS: Record<TopicStatus, string> = {
  COMPLETED: '#10b981',
  IN_PROGRESS: '#00b4ff',
  NEEDS_REVISION: '#f59e0b',
  NOT_STARTED: '#475569',
};

const STATUS_LABELS: Record<TopicStatus, string> = {
  COMPLETED: 'Completed',
  IN_PROGRESS: 'In progress',
  NEEDS_REVISION: 'Needs revision',
  NOT_STARTED: 'Not started',
};

const AXIS_TICK = { fill: '#94a3b8', fontSize: 11 } as const;
const GRID_STROKE = 'rgba(255,255,255,0.06)';

interface TooltipRow {
  label: string;
  value: string;
  color?: string;
}

/** Shared glass tooltip matching the app's card styling. */
function ChartTooltip({ title, rows }: { title?: string; rows: TooltipRow[] }) {
  return (
    <div className="rounded-xl border border-white/10 bg-ink-800/95 px-3 py-2 text-xs shadow-glow-sm backdrop-blur-xl">
      {title ? <p className="mb-1 font-semibold text-slate-200">{title}</p> : null}
      {rows.map((r) => (
        <p key={r.label} className="flex items-center gap-2 text-slate-300">
          {r.color ? (
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: r.color }} />
          ) : null}
          <span className="text-slate-400">{r.label}</span>
          <span className="ml-auto font-medium tabular-nums text-white">{r.value}</span>
        </p>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Assessment score trend (area, single brand series, pass-threshold marker)
// ---------------------------------------------------------------------------

export interface ScorePoint {
  index: number;
  label: string;
  topicName: string;
  score: number;
  passed: boolean;
}

export function ScoreTrendChart({ data }: { data: ScorePoint[] }) {
  return (
    <ResponsiveContainer width="100%" height={240}>
      <AreaChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: -16 }}>
        <defs>
          <linearGradient id="score-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#00b4ff" stopOpacity={0.35} />
            <stop offset="100%" stopColor="#00b4ff" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke={GRID_STROKE} vertical={false} />
        <XAxis dataKey="label" tick={AXIS_TICK} tickLine={false} axisLine={false} />
        <YAxis
          domain={[0, 100]}
          ticks={[0, 25, 50, 75, 100]}
          tick={AXIS_TICK}
          tickLine={false}
          axisLine={false}
          width={44}
        />
        <ReferenceLine
          y={PASS_THRESHOLD}
          stroke="#10b981"
          strokeDasharray="4 4"
          strokeOpacity={0.7}
          label={{ value: `Pass ${PASS_THRESHOLD}%`, fill: '#34d399', fontSize: 10, position: 'insideTopRight' }}
        />
        <Tooltip
          cursor={{ stroke: 'rgba(255,255,255,0.15)' }}
          content={({ active, payload }) => {
            if (!active || !payload?.length) return null;
            const p = payload[0]?.payload as ScorePoint | undefined;
            if (!p) return null;
            return (
              <ChartTooltip
                title={p.topicName}
                rows={[
                  { label: 'Score', value: `${p.score}%`, color: '#00b4ff' },
                  { label: 'Result', value: p.passed ? 'Passed' : 'Failed' },
                ]}
              />
            );
          }}
        />
        <Area
          type="monotone"
          dataKey="score"
          stroke="#00b4ff"
          strokeWidth={2}
          fill="url(#score-fill)"
          dot={{ r: 3, fill: '#00b4ff', strokeWidth: 0 }}
          activeDot={{ r: 5, stroke: '#0b1220', strokeWidth: 2 }}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}

// ---------------------------------------------------------------------------
// Skill completion (horizontal bars, single brand hue, direct % labels)
// ---------------------------------------------------------------------------

export interface SkillBar {
  name: string;
  completionPct: number;
}

export function SkillCompletionChart({ data }: { data: SkillBar[] }) {
  const height = Math.max(140, data.length * 40 + 24);
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} layout="vertical" margin={{ top: 4, right: 36, bottom: 4, left: 8 }}>
        <CartesianGrid stroke={GRID_STROKE} horizontal={false} />
        <XAxis
          type="number"
          domain={[0, 100]}
          ticks={[0, 50, 100]}
          tick={AXIS_TICK}
          tickLine={false}
          axisLine={false}
          unit="%"
        />
        <YAxis
          type="category"
          dataKey="name"
          tick={AXIS_TICK}
          tickLine={false}
          axisLine={false}
          width={140}
        />
        <Tooltip
          cursor={{ fill: 'rgba(255,255,255,0.04)' }}
          content={({ active, payload }) => {
            if (!active || !payload?.length) return null;
            const p = payload[0]?.payload as SkillBar | undefined;
            if (!p) return null;
            return (
              <ChartTooltip
                title={p.name}
                rows={[{ label: 'Complete', value: `${p.completionPct}%`, color: '#00b4ff' }]}
              />
            );
          }}
        />
        <Bar dataKey="completionPct" fill="#00b4ff" radius={[0, 4, 4, 0]} barSize={16} maxBarSize={16}>
          <LabelList
            dataKey="completionPct"
            position="right"
            formatter={(v: number) => `${v}%`}
            fill="#cbd5e1"
            fontSize={11}
          />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

// ---------------------------------------------------------------------------
// Topic status breakdown (segmented bar — reserved status colours + labels)
// ---------------------------------------------------------------------------

export interface StatusSlice {
  status: TopicStatus;
  value: number;
}

/** A single stacked horizontal bar of status segments, with a labelled legend.
 *  A segmented bar (not a pie) reads magnitude far better and every segment is
 *  named in the legend below, so colour is never the only signal. */
export function TopicStatusBar({ data, total }: { data: StatusSlice[]; total: number }) {
  const row: Record<string, number | string> = { name: 'topics' };
  for (const s of data) row[s.status] = s.value;
  const present = data.filter((s) => s.value > 0);

  return (
    <div className="space-y-4">
      <ResponsiveContainer width="100%" height={56}>
        <BarChart data={[row]} layout="vertical" margin={{ top: 0, right: 0, bottom: 0, left: 0 }} barCategoryGap={0}>
          <XAxis type="number" domain={[0, total || 1]} hide />
          <YAxis type="category" dataKey="name" hide />
          <Tooltip
            cursor={{ fill: 'transparent' }}
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null;
              return (
                <ChartTooltip
                  rows={payload
                    .filter((p) => typeof p.value === 'number' && p.value > 0)
                    .map((p) => ({
                      label: STATUS_LABELS[p.dataKey as TopicStatus],
                      value: String(p.value),
                      color: STATUS_COLORS[p.dataKey as TopicStatus],
                    }))}
                />
              );
            }}
          />
          {(Object.keys(STATUS_COLORS) as TopicStatus[]).map((status, i, arr) => (
            <Bar
              key={status}
              dataKey={status}
              stackId="s"
              fill={STATUS_COLORS[status]}
              // 2px surface gap between segments; round the outer ends of the bar.
              radius={
                i === 0 ? [6, 0, 0, 6] : i === arr.length - 1 ? [0, 6, 6, 0] : 0
              }
            >
              <Cell fill={STATUS_COLORS[status]} />
            </Bar>
          ))}
        </BarChart>
      </ResponsiveContainer>

      <ul className="grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-4">
        {(Object.keys(STATUS_COLORS) as TopicStatus[]).map((status) => {
          const slice = present.find((s) => s.status === status);
          const value = slice?.value ?? 0;
          return (
            <li key={status} className="flex items-center gap-2 text-sm">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: STATUS_COLORS[status] }} />
              <span className="text-slate-400">{STATUS_LABELS[status]}</span>
              <span className="ml-auto font-semibold tabular-nums text-white">{value}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

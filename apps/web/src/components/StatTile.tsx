import type { LucideIcon } from 'lucide-react';
import { motion } from 'framer-motion';
import { fadeUp } from '@/lib/animations';

/**
 * Compact metric tile for overview rows. Values are passed in by the caller —
 * this component never invents numbers. Use `muted` for a "nothing yet" state.
 */
export function StatTile({
  icon: Icon,
  label,
  value,
  hint,
  muted = false,
}: {
  icon: LucideIcon;
  label: string;
  value: ReactNodeLike;
  hint?: string;
  muted?: boolean;
}) {
  return (
    <motion.div
      variants={fadeUp}
      className="group relative overflow-hidden rounded-2xl border border-white/10 bg-white/[0.035] p-5 backdrop-blur-xl transition-colors hover:border-brand-400/40"
    >
      <div className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-brand-500/[0.08] blur-2xl opacity-0 transition-opacity duration-500 group-hover:opacity-100" />
      <div className="flex items-center gap-2 text-slate-400">
        <Icon className="h-4 w-4 text-brand-400" strokeWidth={2} />
        <span className="text-[11px] font-semibold uppercase tracking-[0.14em]">{label}</span>
      </div>
      <div
        className={`mt-3 font-display text-3xl font-bold tabular-nums ${
          muted ? 'text-slate-600' : 'text-white'
        }`}
      >
        {value}
      </div>
      {hint ? <p className="mt-1 text-xs text-slate-500">{hint}</p> : null}
    </motion.div>
  );
}

type ReactNodeLike = string | number | JSX.Element;

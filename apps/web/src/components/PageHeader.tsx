import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { motion } from 'framer-motion';

/**
 * Consistent page title block used across the authenticated app — a small
 * HUD kicker (optionally with an icon), a display heading, a supporting line,
 * and an optional right-aligned action. Keeps every page on the same rhythm.
 */
export function PageHeader({
  kicker,
  icon: Icon,
  title,
  subtitle,
  action,
  back,
}: {
  kicker?: string;
  icon?: LucideIcon;
  title: ReactNode;
  subtitle?: ReactNode;
  action?: ReactNode;
  back?: ReactNode;
}) {
  return (
    <motion.header
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      className="space-y-3"
    >
      {back}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          {kicker ? (
            <p className="hud-label mb-2 flex items-center gap-1.5 text-brand-300">
              {Icon ? <Icon className="h-3.5 w-3.5" strokeWidth={2.25} /> : null}
              {kicker}
            </p>
          ) : null}
          <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">{title}</h1>
          {subtitle ? <p className="mt-1.5 text-slate-400">{subtitle}</p> : null}
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </div>
    </motion.header>
  );
}

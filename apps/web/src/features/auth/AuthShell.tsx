import type { ReactNode } from 'react';
import { motion } from 'framer-motion';
import { Logo } from '@/components/Logo';
import { Atmosphere } from '@/components/Atmosphere';
import { fadeUp, stagger } from '@/lib/animations';

/** Shared two-column shell for the auth pages. */
export function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="relative grid min-h-screen lg:grid-cols-2">
      <Atmosphere />

      {/* Brand panel */}
      <div className="relative hidden flex-col justify-between overflow-hidden border-r border-white/10 bg-white/[0.02] p-12 lg:flex">
        <motion.div
          initial={{ opacity: 0, y: -16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="relative"
        >
          <Logo size="lg" />
        </motion.div>
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
          className="relative max-w-md"
        >
          <p className="hud-label mb-4 text-brand-300">AI interview preparation</p>
          <h2 className="text-3xl font-bold uppercase leading-tight tracking-tight text-white">
            Don&apos;t just prepare.
            <br />
            <span className="text-shimmer">Prove you&apos;re ready.</span>
          </h2>
          <p className="mt-4 text-slate-400">
            Upload a job description and Rivaro builds a personalized roadmap, teaches each topic,
            and makes you prove mastery before the interview.
          </p>
        </motion.div>
        <p className="relative text-xs text-slate-600">© {new Date().getFullYear()} Rivaro</p>
      </div>

      {/* Form panel */}
      <div className="relative flex flex-col justify-center overflow-hidden px-6 py-12 sm:px-12">
        <motion.div
          variants={stagger(0.07)}
          initial="hidden"
          animate="show"
          className="relative mx-auto w-full max-w-sm"
        >
          <motion.div variants={fadeUp} className="mb-8 lg:hidden">
            <Logo />
          </motion.div>
          <motion.h1 variants={fadeUp} className="text-2xl font-bold text-white">
            {title}
          </motion.h1>
          {subtitle ? (
            <motion.p variants={fadeUp} className="mt-2 text-sm text-slate-400">
              {subtitle}
            </motion.p>
          ) : null}
          <motion.div variants={fadeUp} className="mt-8">
            {children}
          </motion.div>
          {footer ? (
            <motion.div variants={fadeUp} className="mt-6 text-sm text-slate-400">
              {footer}
            </motion.div>
          ) : null}
        </motion.div>
      </div>
    </div>
  );
}

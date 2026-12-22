import { motion } from 'framer-motion';

/**
 * Ambient animated background: a faint grid, drifting gradient orbs, and a soft
 * vignette. Pure decoration — pointer-events disabled, reduced-motion friendly.
 */
export function AuroraBackground({ dense = false }: { dense?: boolean }) {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      {/* faint grid */}
      <div className="absolute inset-0 bg-grid-faint bg-grid opacity-60 [mask-image:radial-gradient(ellipse_at_center,black_20%,transparent_75%)]" />

      {/* drifting orbs */}
      <motion.div
        className="absolute -left-24 top-[-10%] h-[36rem] w-[36rem] rounded-full bg-brand-500/25 blur-[120px]"
        animate={{ x: [0, 40, 0], y: [0, 30, 0] }}
        transition={{ duration: 18, repeat: Infinity, ease: 'easeInOut' }}
      />
      <motion.div
        className="absolute right-[-10%] top-[20%] h-[30rem] w-[30rem] rounded-full bg-cyan-glow/20 blur-[120px]"
        animate={{ x: [0, -30, 0], y: [0, 40, 0] }}
        transition={{ duration: 22, repeat: Infinity, ease: 'easeInOut' }}
      />
      {dense ? (
        <motion.div
          className="absolute bottom-[-20%] left-1/3 h-[34rem] w-[34rem] rounded-full bg-brand-700/25 blur-[140px]"
          animate={{ x: [0, 50, 0], y: [0, -30, 0] }}
          transition={{ duration: 26, repeat: Infinity, ease: 'easeInOut' }}
        />
      ) : null}

      {/* top light sweep */}
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-brand-400/50 to-transparent" />
    </div>
  );
}

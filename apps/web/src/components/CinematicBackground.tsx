import { motion } from 'framer-motion';

/**
 * Fixed, full-viewport cinematic backdrop for the landing page: a deep steel
 * gradient wash, slowly drifting light pools, a faint grid, and a top vignette.
 * Replaces the reference's scroll-scrubbed video with a lightweight, asset-free
 * animation. Decorative only.
 */
export function CinematicBackground() {
  return (
    <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[#010409]" aria-hidden>
      {/* base steel wash */}
      <div className="absolute inset-0 bg-gradient-to-b from-steel-900/40 via-[#010409] to-[#010409]" />

      {/* faint grid, masked to center */}
      <div className="absolute inset-0 bg-grid-faint bg-grid opacity-40 [mask-image:radial-gradient(ellipse_at_center,black_10%,transparent_70%)]" />

      {/* drifting light pools */}
      <motion.div
        className="absolute -left-32 top-[-15%] h-[42rem] w-[42rem] rounded-full bg-steel-600/30 blur-[140px]"
        animate={{ x: [0, 60, 0], y: [0, 40, 0] }}
        transition={{ duration: 24, repeat: Infinity, ease: 'easeInOut' }}
      />
      <motion.div
        className="absolute right-[-15%] top-[10%] h-[38rem] w-[38rem] rounded-full bg-steel-400/20 blur-[150px]"
        animate={{ x: [0, -50, 0], y: [0, 50, 0] }}
        transition={{ duration: 30, repeat: Infinity, ease: 'easeInOut' }}
      />
      <motion.div
        className="absolute bottom-[-25%] left-1/3 h-[40rem] w-[40rem] rounded-full bg-steel-700/25 blur-[160px]"
        animate={{ x: [0, 50, 0], y: [0, -40, 0] }}
        transition={{ duration: 34, repeat: Infinity, ease: 'easeInOut' }}
      />

      {/* top light line + vignette */}
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-steel-300/40 to-transparent" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_55%,rgba(1,4,9,0.85)_100%)]" />
    </div>
  );
}

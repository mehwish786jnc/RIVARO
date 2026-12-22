import { motion } from 'framer-motion';

const GRAIN =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='140' height='140'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")";

/** Animated film-grain + radial vignette atmosphere. Decorative, non-blocking. */
export function GrainOverlay() {
  return (
    <>
      <motion.div
        aria-hidden
        className="pointer-events-none fixed inset-0 z-30 opacity-[0.045] mix-blend-overlay"
        style={{ backgroundImage: GRAIN, backgroundSize: '140px 140px' }}
        animate={{ backgroundPosition: ['0px 0px', '140px 70px', '70px 140px', '0px 0px'] }}
        transition={{ duration: 0.8, repeat: Infinity, ease: 'linear' }}
      />
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 z-30 bg-[radial-gradient(ellipse_at_center,transparent_55%,rgba(4,7,15,0.9)_100%)]"
      />
    </>
  );
}

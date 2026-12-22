import { motion } from 'framer-motion';

const GRAIN =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='140' height='140'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")";

/**
 * Lightweight cinematic backdrop shared by the authenticated app and the auth
 * pages — matches the landing's theme (electric-blue glow, faint grid, film
 * grain, vignette) without the heavy WebGL scene. Fixed and decorative.
 */
export function Atmosphere({ glow = true }: { glow?: boolean }) {
  return (
    <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[#04070f]" aria-hidden>
      {glow ? (
        <>
          <div className="absolute -left-40 top-[-20%] h-[40rem] w-[40rem] rounded-full bg-brand-500/[0.10] blur-[150px]" />
          <div className="absolute right-[-15%] top-[8%] h-[32rem] w-[32rem] rounded-full bg-cyan-glow/[0.06] blur-[150px]" />
        </>
      ) : null}

      {/* faint grid, masked to the centre */}
      <div className="absolute inset-0 bg-grid-faint bg-grid opacity-30 [mask-image:radial-gradient(ellipse_at_center,black_5%,transparent_70%)]" />

      {/* top hairline + vignette */}
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-brand-400/30 to-transparent" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_60%,rgba(4,7,15,0.85)_100%)]" />

      {/* film grain */}
      <motion.div
        className="absolute inset-0 opacity-[0.04] mix-blend-overlay"
        style={{ backgroundImage: GRAIN, backgroundSize: '140px 140px' }}
        animate={{ backgroundPosition: ['0px 0px', '140px 70px', '70px 140px', '0px 0px'] }}
        transition={{ duration: 0.8, repeat: Infinity, ease: 'linear' }}
      />
    </div>
  );
}

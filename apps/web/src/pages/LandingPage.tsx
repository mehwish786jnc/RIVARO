import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
} from 'framer-motion';
import Lenis from 'lenis';
import { GrainOverlay } from '@/landing/hud/GrainOverlay';
import { TopBar } from '@/landing/hud/TopBar';
import { LeftRail } from '@/landing/hud/LeftRail';
import { BottomBar } from '@/landing/hud/BottomBar';
import { MenuDrawer } from '@/landing/hud/MenuDrawer';
import { StageOverlay } from '@/landing/StageOverlay';
import { STAGES, stageIndexFor } from '@/landing/data/stages';
import { useAuth } from '@/features/auth/AuthProvider';

// The WebGL scene (three.js + R3F + postprocessing) is heavy; load it only on
// the landing route, and never for reduced-motion users.
const SceneCanvas = lazy(() =>
  import('@/landing/canvas/SceneCanvas').then((m) => ({ default: m.SceneCanvas })),
);

/** Smooth momentum scrolling via Lenis (skipped for reduced-motion users). */
function useLenis(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    const lenis = new Lenis({ duration: 1.1, smoothWheel: true });
    let raf = 0;
    const loop = (time: number) => {
      lenis.raf(time);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      lenis.destroy();
    };
  }, [enabled]);
}

export function LandingPage() {
  const { isAuthenticated } = useAuth();
  const reduceMotion = useReducedMotion() ?? false;
  const launchCta = isAuthenticated
    ? { label: 'OPEN DASHBOARD', to: '/dashboard' }
    : { label: 'LAUNCH RIVARO', to: '/signup' };

  const stageWrapRef = useRef<HTMLDivElement | null>(null);
  const progressRef = useRef(0);
  const [stage, setStage] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);

  const { scrollYProgress } = useScroll({
    target: stageWrapRef,
    offset: ['start start', 'end end'],
  });

  useMotionValueEvent(scrollYProgress, 'change', (v) => {
    progressRef.current = v;
    const next = stageIndexFor(v);
    setStage((prev) => (prev === next ? prev : next));
  });

  useLenis(!reduceMotion);

  // Reduced-motion: static hero, no WebGL, no scroll choreography.
  if (reduceMotion) return <StaticFallback cta={launchCta} />;

  return (
    <div className="relative bg-[#04070f] text-[#f5f8ff]">
      <Suspense fallback={null}>
        <SceneCanvas progress={progressRef} />
      </Suspense>
      <GrainOverlay />

      <TopBar onMenu={() => setMenuOpen(true)} />
      <LeftRail progress={scrollYProgress} stage={stage} />
      <BottomBar progress={scrollYProgress} cta={launchCta} />
      <MenuDrawer open={menuOpen} onClose={() => setMenuOpen(false)} cta={launchCta} />

      {/* Tall scroll driver; the sticky layer pins the text over the scene. */}
      <div ref={stageWrapRef} className="relative h-[400vh]">
        <div className="sticky top-0 h-screen overflow-hidden">
          <StageOverlay progress={scrollYProgress} cta={launchCta} />
        </div>
      </div>
    </div>
  );
}

/** Crossfade fallback honouring prefers-reduced-motion. */
function StaticFallback({ cta }: { cta: { label: string; to: string } }) {
  const first = STAGES[0]!;
  const last = STAGES[STAGES.length - 1]!;
  return (
    <div className="relative min-h-screen bg-[#04070f] text-[#f5f8ff]">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(44,125,255,0.18),transparent_60%)]" />
      <header className="relative z-10 flex items-center justify-between px-6 py-5">
        <Link to="/" className="flex items-center gap-2.5">
          <span className="grid h-7 w-7 place-items-center rounded-md bg-brand-gradient text-xs font-black text-[#04070f]">
            R
          </span>
          <span className="text-sm font-bold tracking-[0.15em]">RIVARO</span>
        </Link>
        <Link to={cta.to} className="btn-primary">
          {cta.label}
        </Link>
      </header>

      <main className="relative z-10 mx-auto flex max-w-3xl flex-col items-center px-6 py-24 text-center">
        <motion.h1
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.6 }}
          className="text-4xl font-bold uppercase leading-tight tracking-tight sm:text-6xl"
        >
          {first.headline[0]} {first.headline[1]}
        </motion.h1>
        <p className="mt-6 max-w-xl text-[#9fb0c8]">{first.body}</p>

        <div className="my-16 h-px w-24 bg-white/15" />

        <h2 className="text-4xl font-bold uppercase leading-tight tracking-tight sm:text-6xl">
          {last.headline[0]} {last.headline[1]}
        </h2>
        <p className="mt-6 max-w-xl text-[#9fb0c8]">{last.body}</p>
        <Link to={cta.to} className="btn-primary mt-10 px-7 py-3.5 text-base">
          {cta.label}
        </Link>
      </main>
    </div>
  );
}

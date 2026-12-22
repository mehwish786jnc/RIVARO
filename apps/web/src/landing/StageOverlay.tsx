import { Link } from 'react-router-dom';
import { motion, useMotionTemplate, useTransform, type MotionValue } from 'framer-motion';
import { STAGES, type Stage } from './data/stages';

function StageText({
  stage,
  index,
  progress,
  ctaOverride,
}: {
  stage: Stage;
  index: number;
  progress: MotionValue<number>;
  ctaOverride?: { label: string; to: string };
}) {
  const [from, to] = stage.range;
  const mid = (from + to) / 2;
  const isFirst = index === 0;
  const isLast = index === STAGES.length - 1;

  // Crossfade: hold full within the window, fade at the edges.
  const opacity = useTransform(
    progress,
    [from - 0.06, from + 0.05, to - 0.05, to + 0.06],
    [isFirst ? 1 : 0, 1, 1, isLast ? 1 : 0],
  );
  const y = useTransform(progress, [from - 0.06, mid, to + 0.06], [48, 0, -48]);
  const blurPx = useTransform(opacity, [0, 1], [10, 0]);
  const filter = useMotionTemplate`blur(${blurPx}px)`;
  const cta = ctaOverride ?? stage.cta;

  return (
    <motion.div
      style={{ opacity, y, filter }}
      className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center"
    >
      <span className="mb-5 text-[11px] font-semibold tracking-[0.3em] text-brand-300 uppercase">
        {stage.kicker}
      </span>
      <h1 className="text-4xl font-bold uppercase leading-[1.04] tracking-tight text-[#f5f8ff] sm:text-7xl">
        {stage.headline[0]}
        <br />
        {stage.headline[1]}
      </h1>
      <p className="mt-6 max-w-xl text-sm leading-relaxed text-[#9fb0c8] sm:text-base">
        {stage.body}
      </p>
      <Link
        to={cta.to}
        className="pointer-events-auto mt-9 inline-flex items-center gap-2 rounded-full border border-white/[0.14] bg-white/[0.04] px-6 py-3.5 text-xs font-semibold tracking-[0.15em] text-[#f5f8ff] backdrop-blur-md transition-all hover:border-brand-400/60 hover:bg-brand-500/10"
      >
        {cta.label}
        <span aria-hidden>→</span>
      </Link>
    </motion.div>
  );
}

/** Crossfading per-stage headlines/copy, pinned over the 3D scene. */
export function StageOverlay({
  progress,
  cta,
}: {
  progress: MotionValue<number>;
  cta: { label: string; to: string };
}) {
  return (
    <div className="pointer-events-none relative z-10 h-full w-full">
      {STAGES.map((stage, i) => (
        <StageText
          key={stage.id}
          stage={stage}
          index={i}
          progress={progress}
          ctaOverride={i === STAGES.length - 1 ? cta : undefined}
        />
      ))}
    </div>
  );
}

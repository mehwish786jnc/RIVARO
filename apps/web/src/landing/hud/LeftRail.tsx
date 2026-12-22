import { motion, useTransform, type MotionValue } from 'framer-motion';
import { STAGES } from '../data/stages';

/**
 * Left rail: a vertical progress track with a dot that travels with scroll and
 * a rotated section label that updates ANALYZE → MAP → PROVE.
 */
export function LeftRail({
  progress,
  stage,
}: {
  progress: MotionValue<number>;
  stage: number;
}) {
  const dotTop = useTransform(progress, [0, 1], ['0%', '100%']);

  return (
    <div className="pointer-events-none fixed left-5 top-1/2 z-40 hidden -translate-y-1/2 flex-col items-center gap-4 sm:flex">
      <span className="text-[10px] font-semibold tracking-widest text-[#9fb0c8] [writing-mode:vertical-rl]">
        {STAGES[stage]?.railLabel ?? 'ANALYZE'}
      </span>
      <div className="relative h-40 w-px bg-white/[0.14]">
        <motion.span
          style={{ top: dotTop }}
          className="absolute left-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-brand-400 shadow-[0_0_10px] shadow-brand-400"
        />
      </div>
      <div className="flex flex-col items-center gap-1.5">
        {STAGES.map((s, i) => (
          <span
            key={s.id}
            className={`h-1.5 w-1.5 rounded-full transition-colors ${
              i === stage ? 'bg-brand-400' : 'bg-white/20'
            }`}
          />
        ))}
      </div>
    </div>
  );
}

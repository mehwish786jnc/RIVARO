import { useEffect, useState } from 'react';
import { motion, useScroll, useTransform, type MotionValue } from 'framer-motion';

/** Tracks viewport height so scroll ranges stay in sync with resizes. */
function useViewportHeight(): number {
  const [vh, setVh] = useState(() => (typeof window === 'undefined' ? 800 : window.innerHeight));
  useEffect(() => {
    const onResize = () => setVh(window.innerHeight);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  return vh;
}

function PetalRing({
  count,
  petalY,
  scale,
  width,
  height,
  tint,
}: {
  count: number;
  petalY: MotionValue<number>;
  scale: MotionValue<number>;
  width: number;
  height: number;
  tint: string;
}) {
  return (
    <>
      {Array.from({ length: count }).map((_, i) => {
        const angle = (360 / count) * i;
        return (
          <div
            key={i}
            className="absolute left-1/2 top-1/2"
            style={{ transform: `translate(-50%, -50%) rotate(${angle}deg)` }}
          >
            <motion.div
              style={{ y: petalY, scale }}
              className="origin-bottom"
            >
              <div
                style={{
                  width,
                  height,
                  background: tint,
                  borderRadius: '50% 50% 50% 50% / 68% 68% 32% 32%',
                  filter: 'blur(2px)',
                  mixBlendMode: 'screen',
                }}
              />
            </motion.div>
          </div>
        );
      })}
    </>
  );
}

/**
 * Scroll-driven procedural "bloom": a steel flower that unfolds as the hero
 * exits and stays open through the feature-card stage, then recedes. Asset-free
 * (CSS + Framer Motion), fixed and centered, decorative only. Reduced-motion
 * users get a static, softly-open flower with no scroll binding.
 */
export function ScrollBloom() {
  const vh = useViewportHeight();
  const { scrollY } = useScroll();
  const reduce =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // 0 at top → 1 after ~1.6 viewports of scrolling.
  const bloom = useTransform(scrollY, [0, vh * 1.6], [0, 1], { clamp: true });

  const groupRotate = useTransform(bloom, [0, 1], [-45, 20]);
  const groupScale = useTransform(bloom, [0, 1], [0.7, 1.05]);
  // Fade in as you leave the hero, hold through the stage, fade out after.
  const groupOpacity = useTransform(
    scrollY,
    [0, vh * 0.25, vh * 1.6, vh * 2.5],
    [0, 0.85, 0.85, 0],
  );

  const petalYOuter = useTransform(bloom, [0, 1], [-18, -104]);
  const petalScaleOuter = useTransform(bloom, [0, 1], [0.35, 1]);
  const petalYInner = useTransform(bloom, [0, 1], [-10, -60]);
  const petalScaleInner = useTransform(bloom, [0, 1], [0.3, 0.8]);
  const coreScale = useTransform(bloom, [0, 1], [0.4, 1]);

  if (reduce) {
    return (
      <div className="pointer-events-none fixed inset-0 z-0 grid place-items-center overflow-hidden opacity-40" aria-hidden>
        <div className="h-64 w-64 rounded-full bg-steel-600/30 blur-3xl" />
      </div>
    );
  }

  return (
    <motion.div
      aria-hidden
      style={{ opacity: groupOpacity }}
      className="pointer-events-none fixed inset-0 z-0 grid place-items-center overflow-hidden"
    >
      <motion.div style={{ rotate: groupRotate, scale: groupScale }} className="relative h-0 w-0">
        {/* ambient halo */}
        <div className="absolute left-1/2 top-1/2 h-80 w-80 -translate-x-1/2 -translate-y-1/2 rounded-full bg-steel-500/10 blur-[90px]" />

        <PetalRing
          count={12}
          petalY={petalYOuter}
          scale={petalScaleOuter}
          width={58}
          height={150}
          tint="linear-gradient(to top, rgba(44,92,136,0.15), rgba(88,134,180,0.55))"
        />
        <PetalRing
          count={8}
          petalY={petalYInner}
          scale={petalScaleInner}
          width={42}
          height={104}
          tint="linear-gradient(to top, rgba(88,134,180,0.2), rgba(173,198,224,0.5))"
        />

        {/* glowing core */}
        <motion.div
          style={{ scale: coreScale }}
          className="absolute left-1/2 top-1/2 h-16 w-16 -translate-x-1/2 -translate-y-1/2 rounded-full bg-steel-200/70 shadow-steel-glow blur-[2px]"
        />
      </motion.div>
    </motion.div>
  );
}

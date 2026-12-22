import { Link } from 'react-router-dom';
import { motion, useTransform, type MotionValue } from 'framer-motion';
import { ChevronDown } from 'lucide-react';

/** Fixed bottom HUD bar: AI label · scroll hint (fades on scroll) · launch CTA. */
export function BottomBar({
  progress,
  cta,
}: {
  progress: MotionValue<number>;
  cta: { label: string; to: string };
}) {
  const hintOpacity = useTransform(progress, [0, 0.04], [1, 0]);

  return (
    <footer className="fixed inset-x-0 bottom-0 z-40 flex items-end justify-between px-5 py-4 sm:px-8">
      <span className="text-[10px] font-semibold tracking-[0.18em] text-[#9fb0c8]">
        AI-POWERED PREP
      </span>

      <motion.div
        style={{ opacity: hintOpacity }}
        className="flex flex-col items-center gap-1 text-[#9fb0c8]"
      >
        <span className="text-[10px] font-semibold tracking-[0.2em]">SCROLL TO EXPLORE</span>
        <motion.span
          animate={{ y: [0, 5, 0] }}
          transition={{ duration: 1.4, repeat: Infinity, ease: 'easeInOut' }}
        >
          <ChevronDown className="h-4 w-4" />
        </motion.span>
      </motion.div>

      <Link
        to={cta.to}
        className="rounded-full border border-brand-400/40 bg-brand-500/10 px-4 py-1.5 text-[10px] font-semibold tracking-[0.15em] text-brand-100 backdrop-blur-md transition-all hover:border-brand-400 hover:bg-brand-500/20"
      >
        {cta.label}
      </Link>
    </footer>
  );
}

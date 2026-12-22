import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';

/** Rivaro wordmark — a rounded electric-blue "R" mark + uppercase wordmark. */
export function Logo({ size = 'md' }: { size?: 'sm' | 'md' | 'lg' }) {
  const dim = size === 'sm' ? 'h-7 w-7' : size === 'lg' ? 'h-10 w-10' : 'h-8 w-8';
  const glyph = size === 'sm' ? 'text-xs' : size === 'lg' ? 'text-lg' : 'text-sm';
  const text = size === 'sm' ? 'text-sm' : size === 'lg' ? 'text-xl' : 'text-base';
  return (
    <Link to="/" className="group inline-flex items-center gap-2.5">
      <motion.span
        className={`relative grid ${dim} place-items-center rounded-md bg-brand-gradient font-black text-ink-950 shadow-glow-sm ${glyph}`}
        whileHover={{ scale: 1.08, rotate: -4 }}
        whileTap={{ scale: 0.95 }}
        transition={{ type: 'spring', stiffness: 400, damping: 15 }}
        aria-hidden
      >
        <span className="absolute inset-0 rounded-md bg-brand-400/40 opacity-0 blur-md transition-opacity group-hover:opacity-100" />
        <span className="relative">R</span>
      </motion.span>
      <span className={`font-bold tracking-[0.15em] text-white ${text}`}>RIVARO</span>
    </Link>
  );
}

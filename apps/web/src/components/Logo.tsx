import { Link } from 'react-router-dom';

/** Rivaro wordmark. The glyph echoes the logo's R/▶ play mark. */
export function Logo({ size = 'md' }: { size?: 'sm' | 'md' | 'lg' }) {
  const dim = size === 'sm' ? 'h-7 w-7' : size === 'lg' ? 'h-11 w-11' : 'h-9 w-9';
  const text = size === 'sm' ? 'text-lg' : size === 'lg' ? 'text-2xl' : 'text-xl';
  return (
    <Link to="/" className="inline-flex items-center gap-2.5">
      <span
        className={`grid ${dim} place-items-center rounded-xl bg-brand-gradient shadow-glow-sm`}
        aria-hidden
      >
        <svg viewBox="0 0 24 24" className="h-1/2 w-1/2 text-ink-950" fill="currentColor">
          <path d="M8 5l9 7-9 7V5z" />
        </svg>
      </span>
      <span className={`font-extrabold tracking-tight text-white ${text}`}>
        Riv<span className="text-brand-400">aro</span>
      </span>
    </Link>
  );
}

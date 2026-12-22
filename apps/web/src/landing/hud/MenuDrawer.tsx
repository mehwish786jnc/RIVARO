import { AnimatePresence, motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { X } from 'lucide-react';

const RIVARO_REPO = 'https://github.com/mehwish786jnc/RIVARO';

const LINKS = [
  { label: 'Skill map', to: '/signup' },
  { label: 'Roadmap', to: '/signup' },
  { label: 'Assessments', to: '/signup' },
  { label: 'Sign in', to: '/login' },
];

/** Full-screen navigation drawer opened from the MENU button. */
export function MenuDrawer({
  open,
  onClose,
  cta,
}: {
  open: boolean;
  onClose: () => void;
  cta: { label: string; to: string };
}) {
  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.3 }}
          className="fixed inset-0 z-50 flex flex-col bg-[#04070f]/95 backdrop-blur-xl"
        >
          <div className="flex items-center justify-between px-5 py-4 sm:px-8">
            <span className="text-sm font-bold tracking-[0.15em] text-[#f5f8ff]">RIVARO</span>
            <button
              onClick={onClose}
              className="flex items-center gap-1.5 rounded-full border border-white/[0.14] px-3 py-1 text-[10px] font-semibold tracking-widest text-[#f5f8ff] transition-colors hover:border-brand-400/60"
            >
              <X className="h-3.5 w-3.5" />
              CLOSE
            </button>
          </div>

          <nav className="flex flex-1 flex-col justify-center gap-2 px-6 sm:px-16">
            {LINKS.map((item, i) => (
              <motion.div
                key={item.label}
                initial={{ opacity: 0, x: -24 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.08 + i * 0.06, ease: [0.22, 1, 0.36, 1] }}
              >
                <Link
                  to={item.to}
                  onClick={onClose}
                  className="inline-block py-2 text-4xl font-bold tracking-tight text-[#f5f8ff] transition-colors hover:text-brand-300 sm:text-6xl"
                >
                  {item.label}
                </Link>
              </motion.div>
            ))}
          </nav>

          <div className="flex items-center justify-between px-6 py-8 sm:px-16">
            <a
              href={RIVARO_REPO}
              target="_blank"
              rel="noreferrer"
              className="text-xs font-semibold tracking-[0.15em] text-[#9fb0c8] hover:text-[#f5f8ff]"
            >
              GITHUB ↗
            </a>
            <Link
              to={cta.to}
              onClick={onClose}
              className="rounded-full bg-brand-gradient px-6 py-3 text-sm font-semibold text-[#04070f] shadow-glow transition-all hover:brightness-110"
            >
              {cta.label}
            </Link>
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

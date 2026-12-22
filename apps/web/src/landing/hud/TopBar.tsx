import { Link } from 'react-router-dom';
import { Menu } from 'lucide-react';

const RIVARO_REPO = 'https://github.com/mehwish786jnc/RIVARO';

type NavItem = { label: string; to: string } | { label: string; href: string };

const NAV: NavItem[] = [
  { label: 'SKILL MAP', to: '/signup' },
  { label: 'ROADMAP', to: '/signup' },
  { label: 'ASSESSMENTS', to: '/signup' },
  { label: 'DOCS', href: `${RIVARO_REPO}#readme` },
  { label: 'GITHUB', href: RIVARO_REPO },
];

/** Fixed top HUD bar: wordmark, section links, EN pill + MENU. */
export function TopBar({ onMenu }: { onMenu: () => void }) {
  return (
    <header className="fixed inset-x-0 top-0 z-40 flex items-center justify-between px-5 py-4 sm:px-8">
      <Link to="/" className="flex items-center gap-2.5">
        <span className="grid h-7 w-7 place-items-center rounded-md bg-brand-gradient text-xs font-black text-[#04070f] shadow-glow-sm">
          R
        </span>
        <span className="text-sm font-bold tracking-[0.15em] text-[#f5f8ff]">RIVARO</span>
      </Link>

      <nav className="hidden items-center gap-6 lg:flex">
        {NAV.map((item) =>
          'href' in item ? (
            <a
              key={item.label}
              href={item.href}
              target="_blank"
              rel="noreferrer"
              className="text-xs font-medium tracking-[0.12em] text-[#9fb0c8] transition-colors hover:text-[#f5f8ff]"
            >
              {item.label}
            </a>
          ) : (
            <Link
              key={item.label}
              to={item.to}
              className="text-xs font-medium tracking-[0.12em] text-[#9fb0c8] transition-colors hover:text-[#f5f8ff]"
            >
              {item.label}
            </Link>
          ),
        )}
      </nav>

      <div className="flex items-center gap-2">
        <span className="rounded-full border border-white/[0.14] px-2.5 py-1 text-[10px] font-semibold tracking-widest text-[#9fb0c8]">
          EN
        </span>
        <button
          onClick={onMenu}
          className="flex items-center gap-1.5 rounded-full border border-white/[0.14] px-3 py-1 text-[10px] font-semibold tracking-widest text-[#f5f8ff] transition-colors hover:border-brand-400/60"
        >
          <Menu className="h-3.5 w-3.5" />
          MENU
        </button>
      </div>
    </header>
  );
}

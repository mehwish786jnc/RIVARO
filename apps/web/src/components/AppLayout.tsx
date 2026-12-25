import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Logo } from './Logo';
import { Atmosphere } from './Atmosphere';
import { useAuth } from '@/features/auth/AuthProvider';
import { useProfile } from '@/features/auth/useProfile';

const NAV = [
  { to: '/dashboard', label: 'Dashboard' },
  { to: '/jd', label: 'Job Descriptions' },
  { to: '/roadmap', label: 'Roadmap' },
  { to: '/assessments', label: 'Assessments' },
  { to: '/profile', label: 'Profile' },
];

/**
 * Which nav item owns the current path. A JD's roadmap lives at
 * `/jd/:id/roadmap` — a child of `/jd` — so default descendant matching would
 * light up "Job Descriptions" there. Route any path ending in `/roadmap` to the
 * Roadmap item instead, and exclude it from the JD item, so exactly one nav
 * item is active and it matches what the page actually shows.
 */
function isNavActive(pathname: string, to: string): boolean {
  if (to === '/roadmap') return pathname === '/roadmap' || pathname.endsWith('/roadmap');
  if (to === '/jd') {
    return (pathname === '/jd' || pathname.startsWith('/jd/')) && !pathname.endsWith('/roadmap');
  }
  return pathname === to || pathname.startsWith(`${to}/`);
}

export function AppLayout() {
  const { signOut } = useAuth();
  const { data: profile } = useProfile();
  const navigate = useNavigate();
  const location = useLocation();

  async function handleSignOut() {
    await signOut();
    navigate('/login', { replace: true });
  }

  return (
    <div className="relative min-h-screen">
      <Atmosphere />

      <motion.header
        initial={{ opacity: 0, y: -16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="sticky top-0 z-30 border-b border-white/10 bg-ink-950/70 backdrop-blur-xl"
      >
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <Logo size="sm" />
          <nav className="hidden items-center gap-1 md:flex">
            {NAV.map((item) => {
              const active = isNavActive(location.pathname, item.to);
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  aria-current={active ? 'page' : undefined}
                  className={`relative rounded-lg px-3 py-2 text-[11px] font-semibold uppercase tracking-[0.12em] transition ${
                    active
                      ? 'text-white'
                      : 'text-slate-400 hover:bg-white/[0.06] hover:text-slate-200'
                  }`}
                >
                  {active ? (
                    <motion.span
                      layoutId="nav-pill"
                      className="absolute inset-0 -z-10 rounded-lg border border-white/10 bg-white/[0.06]"
                      transition={{ type: 'spring', stiffness: 400, damping: 32 }}
                    />
                  ) : null}
                  {item.label}
                </NavLink>
              );
            })}
          </nav>
          <div className="flex items-center gap-3">
            <span className="hidden text-sm text-slate-400 sm:block">
              {profile?.fullName || profile?.email}
            </span>
            <motion.button
              onClick={handleSignOut}
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
              className="btn-secondary px-3 py-2 text-xs"
            >
              Sign out
            </motion.button>
          </div>
        </div>
      </motion.header>

      <main className="relative mx-auto max-w-6xl px-4 py-8">
        <motion.div
          key={location.pathname}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
        >
          <Outlet />
        </motion.div>
      </main>
    </div>
  );
}

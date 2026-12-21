import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Logo } from './Logo';
import { useAuth } from '@/features/auth/AuthProvider';
import { useProfile } from '@/features/auth/useProfile';

const NAV = [
  { to: '/dashboard', label: 'Dashboard' },
  { to: '/jd', label: 'Job Descriptions', soon: true },
  { to: '/roadmap', label: 'Roadmap', soon: true },
  { to: '/assessments', label: 'Assessments', soon: true },
  { to: '/profile', label: 'Profile' },
];

export function AppLayout() {
  const { signOut } = useAuth();
  const { data: profile } = useProfile();
  const navigate = useNavigate();

  async function handleSignOut() {
    await signOut();
    navigate('/login', { replace: true });
  }

  return (
    <div className="min-h-screen bg-ink-950">
      <header className="sticky top-0 z-20 border-b border-ink-800 bg-ink-950/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <Logo size="sm" />
          <nav className="hidden items-center gap-1 md:flex">
            {NAV.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `relative rounded-lg px-3 py-2 text-sm font-medium transition ${
                    isActive
                      ? 'bg-ink-800 text-white'
                      : 'text-slate-400 hover:bg-ink-800/60 hover:text-slate-200'
                  }`
                }
              >
                {item.label}
                {item.soon ? (
                  <span className="ml-1.5 rounded bg-ink-700 px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-slate-400">
                    soon
                  </span>
                ) : null}
              </NavLink>
            ))}
          </nav>
          <div className="flex items-center gap-3">
            <span className="hidden text-sm text-slate-400 sm:block">
              {profile?.fullName || profile?.email}
            </span>
            <button onClick={handleSignOut} className="btn-secondary px-3 py-2">
              Sign out
            </button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8">
        <Outlet />
      </main>
    </div>
  );
}

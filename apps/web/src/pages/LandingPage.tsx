import { Link } from 'react-router-dom';
import { Logo } from '@/components/Logo';
import { useAuth } from '@/features/auth/AuthProvider';

const STEPS = [
  { title: 'Upload a JD', body: 'PDF, DOCX, or paste text. We extract a weighted skill map — nothing invented.' },
  { title: 'Get a roadmap', body: 'A day-by-day plan bounded by your interview date and daily study hours.' },
  { title: 'Learn each topic', body: 'Exam-ready explanations, examples, and the questions that actually get asked.' },
  { title: 'Prove mastery', body: 'Graded assessments. Score 85% to unlock the next level. No faking it.' },
];

export function LandingPage() {
  const { isAuthenticated } = useAuth();
  const cta = isAuthenticated ? '/dashboard' : '/signup';

  return (
    <div className="min-h-screen bg-ink-950">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-4 py-5">
        <Logo />
        <nav className="flex items-center gap-2">
          {isAuthenticated ? (
            <Link to="/dashboard" className="btn-primary">
              Go to dashboard
            </Link>
          ) : (
            <>
              <Link to="/login" className="btn-ghost">
                Sign in
              </Link>
              <Link to="/signup" className="btn-primary">
                Get started
              </Link>
            </>
          )}
        </nav>
      </header>

      <section className="relative overflow-hidden">
        <div
          className="pointer-events-none absolute left-1/2 top-0 h-[32rem] w-[32rem] -translate-x-1/2 rounded-full bg-brand-500/20 blur-3xl"
          aria-hidden
        />
        <div className="relative mx-auto max-w-3xl px-4 pb-20 pt-16 text-center sm:pt-24">
          <span className="inline-flex items-center rounded-full border border-ink-700 bg-ink-900 px-3 py-1 text-xs font-medium text-brand-300">
            AI-powered interview preparation
          </span>
          <h1 className="mt-6 text-4xl font-extrabold leading-tight tracking-tight text-white sm:text-6xl">
            Don&apos;t just prepare.
            <br />
            <span className="bg-brand-gradient bg-clip-text text-transparent">
              Prove you&apos;re ready.
            </span>
          </h1>
          <p className="mx-auto mt-6 max-w-xl text-lg text-slate-400">
            Rivaro turns a job description into a personalized study plan, teaches you every topic,
            and makes you prove mastery with graded assessments — all progress saved, on every device.
          </p>
          <div className="mt-9 flex items-center justify-center gap-3">
            <Link to={cta} className="btn-primary px-6 py-3 text-base">
              {isAuthenticated ? 'Open dashboard' : 'Start preparing free'}
            </Link>
            <a href="#how" className="btn-secondary px-6 py-3 text-base">
              How it works
            </a>
          </div>
        </div>
      </section>

      <section id="how" className="mx-auto max-w-6xl px-4 pb-24">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((s, i) => (
            <div key={s.title} className="card">
              <div className="grid h-9 w-9 place-items-center rounded-lg bg-ink-800 text-sm font-bold text-brand-400">
                {i + 1}
              </div>
              <h3 className="mt-4 font-semibold text-white">{s.title}</h3>
              <p className="mt-2 text-sm text-slate-400">{s.body}</p>
            </div>
          ))}
        </div>
      </section>

      <footer className="border-t border-ink-800">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-6 text-sm text-slate-500">
          <span>© {new Date().getFullYear()} Rivaro</span>
          <span>Prove you&apos;re ready.</span>
        </div>
      </footer>
    </div>
  );
}

import { Link } from 'react-router-dom';
import { useProfile } from '@/features/auth/useProfile';
import { Spinner } from '@/components/Spinner';
import { Alert } from '@/components/Alert';

/**
 * Phase 1 dashboard. Confirms the authenticated, persisted session works
 * end-to-end (profile loaded from the API). Real analytics, roadmap and
 * assessment widgets arrive in Phase 5 — surfaced here as clearly-labelled
 * "coming next" states rather than fake data.
 */
export function DashboardPage() {
  const { data: profile, isLoading, isError } = useProfile();

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-2xl font-bold text-white">
          {isLoading ? 'Welcome' : `Welcome${profile?.fullName ? `, ${profile.fullName}` : ''}`}
        </h1>
        <p className="mt-1 text-slate-400">
          Your preparation lives here. Everything you do is saved to your account.
        </p>
      </header>

      {isError ? (
        <Alert variant="error">
          We couldn&apos;t load your profile. Make sure the API is running and try refreshing.
        </Alert>
      ) : null}

      {isLoading ? (
        <div className="card">
          <Spinner label="Loading your profile…" />
        </div>
      ) : (
        <div className="card">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-400">
            Account
          </h2>
          <dl className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <dt className="text-xs text-slate-500">Email</dt>
              <dd className="text-slate-100">{profile?.email}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Target role</dt>
              <dd className="text-slate-100">{profile?.targetRole || '—'}</dd>
            </div>
          </dl>
          <p className="mt-4 text-sm text-emerald-400">
            ✓ Session persisted — refresh the page or sign in from another device and you&apos;ll
            land right back here.
          </p>
        </div>
      )}

      <section>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-400">
          Get started
        </h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <NextStep
            n={1}
            title="Upload a job description"
            body="We'll analyze it into a weighted skill map."
            soon
          />
          <NextStep n={2} title="Generate your roadmap" body="A day-by-day plan to your interview date." soon />
          <NextStep n={3} title="Study & prove mastery" body="Learn each topic, then pass the assessment." soon />
        </div>
        <p className="mt-4 text-sm text-slate-500">
          These unlock as later phases ship. You can still manage your{' '}
          <Link to="/profile" className="text-brand-400 hover:underline">
            profile
          </Link>{' '}
          now.
        </p>
      </section>
    </div>
  );
}

function NextStep({
  n,
  title,
  body,
  soon,
}: {
  n: number;
  title: string;
  body: string;
  soon?: boolean;
}) {
  return (
    <div className="card relative">
      {soon ? (
        <span className="absolute right-4 top-4 rounded bg-ink-700 px-2 py-0.5 text-[10px] uppercase tracking-wide text-slate-400">
          soon
        </span>
      ) : null}
      <div className="grid h-9 w-9 place-items-center rounded-lg bg-ink-800 text-sm font-bold text-brand-400">
        {n}
      </div>
      <h3 className="mt-4 font-semibold text-white">{title}</h3>
      <p className="mt-2 text-sm text-slate-400">{body}</p>
    </div>
  );
}

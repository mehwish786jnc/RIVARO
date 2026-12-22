import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/features/auth/AuthProvider';
import { FullPageSpinner } from '@/components/Spinner';
import { AuthShell } from '@/features/auth/AuthShell';
import { Alert } from '@/components/Alert';

/**
 * OAuth landing page. Supabase (detectSessionInUrl) exchanges the code for a
 * session during AuthProvider init; once that resolves we send the user on.
 */
export function AuthCallbackPage() {
  const { initializing, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [timedOut, setTimedOut] = useState(false);

  useEffect(() => {
    if (initializing) return;
    if (isAuthenticated) {
      navigate('/dashboard', { replace: true });
    } else {
      // Give the code-exchange a brief grace period before declaring failure.
      const t = setTimeout(() => setTimedOut(true), 4000);
      return () => clearTimeout(t);
    }
  }, [initializing, isAuthenticated, navigate]);

  if (timedOut) {
    return (
      <AuthShell title="Sign-in didn't complete" subtitle="Something interrupted the Google sign-in.">
        <Alert variant="error">
          We couldn&apos;t finish signing you in. Please{' '}
          <a href="/login" className="font-medium underline">
            try again
          </a>
          .
        </Alert>
      </AuthShell>
    );
  }

  return <FullPageSpinner label="Finishing sign-in…" />;
}

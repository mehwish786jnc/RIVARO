import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AuthShell } from '@/features/auth/AuthShell';
import { ResetSchema, type ResetValues } from '@/features/auth/schemas';
import { useAuth } from '@/features/auth/AuthProvider';
import { Alert } from '@/components/Alert';

/**
 * Landing page for the Supabase password-recovery link. Supabase puts a
 * recovery session in the URL (detectSessionInUrl), so updateUser works here.
 */
export function ResetPasswordPage() {
  const { updatePassword } = useAuth();
  const navigate = useNavigate();
  const [formError, setFormError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetValues>({ resolver: zodResolver(ResetSchema) });

  async function onSubmit(values: ResetValues) {
    setFormError(null);
    try {
      await updatePassword(values.password);
      setDone(true);
      setTimeout(() => navigate('/dashboard', { replace: true }), 1200);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to update password');
    }
  }

  return (
    <AuthShell title="Set a new password" subtitle="Choose a strong password you don't use elsewhere.">
      {done ? (
        <Alert variant="success">Password updated. Redirecting you to your dashboard…</Alert>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          {formError ? <Alert variant="error">{formError}</Alert> : null}
          <div>
            <label className="label" htmlFor="password">
              New password
            </label>
            <input
              id="password"
              type="password"
              autoComplete="new-password"
              className="input"
              {...register('password')}
            />
            {errors.password ? <p className="field-error">{errors.password.message}</p> : null}
          </div>
          <div>
            <label className="label" htmlFor="confirmPassword">
              Confirm new password
            </label>
            <input
              id="confirmPassword"
              type="password"
              autoComplete="new-password"
              className="input"
              {...register('confirmPassword')}
            />
            {errors.confirmPassword ? (
              <p className="field-error">{errors.confirmPassword.message}</p>
            ) : null}
          </div>
          <button type="submit" className="btn-primary w-full" disabled={isSubmitting}>
            {isSubmitting ? 'Updating…' : 'Update password'}
          </button>
        </form>
      )}
    </AuthShell>
  );
}

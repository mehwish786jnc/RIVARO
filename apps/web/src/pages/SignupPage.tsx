import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AuthShell } from '@/features/auth/AuthShell';
import { SignupSchema, type SignupValues } from '@/features/auth/schemas';
import { useAuth } from '@/features/auth/AuthProvider';
import { GoogleAuthButton } from '@/features/auth/GoogleAuthButton';
import { supabase } from '@/lib/supabase';
import { Alert } from '@/components/Alert';

export function SignupPage() {
  const { signUp } = useAuth();
  const navigate = useNavigate();
  const [formError, setFormError] = useState<string | null>(null);
  const [needsConfirmation, setNeedsConfirmation] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SignupValues>({ resolver: zodResolver(SignupSchema) });

  async function onSubmit(values: SignupValues) {
    setFormError(null);
    try {
      await signUp(values.email, values.password, values.fullName);
      // If email confirmation is enabled in Supabase, no session is returned yet.
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (session) {
        navigate('/dashboard', { replace: true });
      } else {
        setNeedsConfirmation(true);
      }
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to create account');
    }
  }

  if (needsConfirmation) {
    return (
      <AuthShell title="Check your inbox" subtitle="One more step to activate your account.">
        <Alert variant="success">
          We&apos;ve sent you a confirmation link. Click it to verify your email, then{' '}
          <Link to="/login" className="font-medium underline">
            sign in
          </Link>
          .
        </Alert>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Create your account"
      subtitle="Start preparing with a plan built around your target role."
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" className="font-medium text-brand-400 hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        {formError ? <Alert variant="error">{formError}</Alert> : null}
        <GoogleAuthButton label="Sign up with Google" />
        <div>
          <label className="label" htmlFor="fullName">
            Full name
          </label>
          <input id="fullName" autoComplete="name" className="input" {...register('fullName')} />
          {errors.fullName ? <p className="field-error">{errors.fullName.message}</p> : null}
        </div>
        <div>
          <label className="label" htmlFor="email">
            Email
          </label>
          <input id="email" type="email" autoComplete="email" className="input" {...register('email')} />
          {errors.email ? <p className="field-error">{errors.email.message}</p> : null}
        </div>
        <div>
          <label className="label" htmlFor="password">
            Password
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
            Confirm password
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
          {isSubmitting ? 'Creating account…' : 'Create account'}
        </button>
      </form>
    </AuthShell>
  );
}

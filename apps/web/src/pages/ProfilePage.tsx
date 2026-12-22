import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { UserCog } from 'lucide-react';
import { UpdateProfileSchema, type UpdateProfileInput } from '@rivaro/shared';
import { useProfile, useUpdateProfile } from '@/features/auth/useProfile';
import { PageHeader } from '@/components/PageHeader';
import { Spinner } from '@/components/Spinner';
import { Alert } from '@/components/Alert';

export function ProfilePage() {
  const { data: profile, isLoading } = useProfile();
  const updateProfile = useUpdateProfile();
  const [saved, setSaved] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
  } = useForm<UpdateProfileInput>({
    resolver: zodResolver(UpdateProfileSchema),
    defaultValues: { fullName: '', targetRole: '' },
  });

  useEffect(() => {
    if (profile) {
      reset({ fullName: profile.fullName ?? '', targetRole: profile.targetRole ?? '' });
    }
  }, [profile, reset]);

  async function onSubmit(values: UpdateProfileInput) {
    setSaved(false);
    await updateProfile.mutateAsync(values);
    setSaved(true);
  }

  const initials =
    profile?.fullName
      ?.trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase())
      .join('') || profile?.email?.[0]?.toUpperCase() || '—';

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <PageHeader
        kicker="Account"
        icon={UserCog}
        title="Profile & settings"
        subtitle="Manage your account details."
      />

      {isLoading ? (
        <div className="card">
          <Spinner label="Loading…" />
        </div>
      ) : (
        <>
          <div className="card flex items-center gap-4">
            <div className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-brand-gradient font-display text-xl font-bold text-ink-950 shadow-glow-sm">
              {initials}
            </div>
            <div className="min-w-0">
              <p className="truncate font-semibold text-white">{profile?.fullName || 'Your account'}</p>
              <p className="truncate text-sm text-slate-400">{profile?.email}</p>
            </div>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="card space-y-4" noValidate>
          {saved ? <Alert variant="success">Profile saved.</Alert> : null}
          {updateProfile.isError ? <Alert variant="error">Could not save. Try again.</Alert> : null}

          <div>
            <label className="label" htmlFor="email">
              Email
            </label>
            <input id="email" className="input opacity-60" value={profile?.email ?? ''} disabled />
            <p className="mt-1 text-xs text-slate-500">
              Managed by your sign-in provider and can&apos;t be changed here.
            </p>
          </div>
          <div>
            <label className="label" htmlFor="fullName">
              Full name
            </label>
            <input id="fullName" className="input" {...register('fullName')} />
            {errors.fullName ? <p className="field-error">{errors.fullName.message}</p> : null}
          </div>
          <div>
            <label className="label" htmlFor="targetRole">
              Target role
            </label>
            <input
              id="targetRole"
              className="input"
              placeholder="e.g. Senior Backend Engineer"
              {...register('targetRole')}
            />
            {errors.targetRole ? <p className="field-error">{errors.targetRole.message}</p> : null}
          </div>
          <button
            type="submit"
            className="btn-primary"
            disabled={updateProfile.isPending || !isDirty}
          >
            {updateProfile.isPending ? 'Saving…' : 'Save changes'}
          </button>
          </form>
        </>
      )}
    </div>
  );
}

import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { UpdateProfileSchema, type UpdateProfileInput } from '@rivaro/shared';
import { useProfile, useUpdateProfile } from '@/features/auth/useProfile';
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

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <header>
        <h1 className="text-2xl font-bold text-white">Profile &amp; settings</h1>
        <p className="mt-1 text-slate-400">Manage your account details.</p>
      </header>

      {isLoading ? (
        <div className="card">
          <Spinner label="Loading…" />
        </div>
      ) : (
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
      )}
    </div>
  );
}

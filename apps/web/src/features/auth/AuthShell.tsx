import type { ReactNode } from 'react';
import { Logo } from '@/components/Logo';

/** Shared two-column shell for the auth pages. */
export function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      {/* Brand panel */}
      <div className="relative hidden flex-col justify-between overflow-hidden bg-ink-900 p-12 lg:flex">
        <div
          className="pointer-events-none absolute -right-20 top-10 h-96 w-96 rounded-full bg-brand-500/20 blur-3xl"
          aria-hidden
        />
        <Logo size="lg" />
        <div className="relative max-w-md">
          <h2 className="text-3xl font-bold leading-tight text-white">
            Don&apos;t just prepare.
            <br />
            <span className="bg-brand-gradient bg-clip-text text-transparent">
              Prove you&apos;re ready.
            </span>
          </h2>
          <p className="mt-4 text-slate-400">
            Upload a job description and Rivaro builds a personalized roadmap,
            teaches each topic, and makes you prove mastery before the interview.
          </p>
        </div>
        <p className="relative text-xs text-slate-600">
          © {new Date().getFullYear()} Rivaro
        </p>
      </div>

      {/* Form panel */}
      <div className="flex flex-col justify-center px-6 py-12 sm:px-12">
        <div className="mx-auto w-full max-w-sm">
          <div className="mb-8 lg:hidden">
            <Logo />
          </div>
          <h1 className="text-2xl font-bold text-white">{title}</h1>
          {subtitle ? <p className="mt-2 text-sm text-slate-400">{subtitle}</p> : null}
          <div className="mt-8">{children}</div>
          {footer ? <div className="mt-6 text-sm text-slate-400">{footer}</div> : null}
        </div>
      </div>
    </div>
  );
}

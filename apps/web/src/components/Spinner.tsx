export function Spinner({ label }: { label?: string }) {
  return (
    <div className="flex items-center gap-3 text-slate-400">
      <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/15 border-t-brand-400" />
      {label ? <span className="text-sm">{label}</span> : null}
    </div>
  );
}

export function FullPageSpinner({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="grid min-h-screen place-items-center bg-ink-950">
      <Spinner label={label} />
    </div>
  );
}

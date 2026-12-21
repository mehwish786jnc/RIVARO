type Variant = 'error' | 'success' | 'info';

const styles: Record<Variant, string> = {
  error: 'border-red-500/40 bg-red-500/10 text-red-300',
  success: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300',
  info: 'border-brand-400/40 bg-brand-500/10 text-brand-200',
};

export function Alert({ variant = 'info', children }: { variant?: Variant; children: React.ReactNode }) {
  return (
    <div className={`rounded-lg border px-3.5 py-2.5 text-sm ${styles[variant]}`} role="alert">
      {children}
    </div>
  );
}

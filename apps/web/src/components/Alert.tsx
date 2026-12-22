import { motion } from 'framer-motion';

type Variant = 'error' | 'success' | 'info' | 'warning';

const styles: Record<Variant, string> = {
  error: 'border-red-500/40 bg-red-500/10 text-red-300',
  success: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300',
  info: 'border-brand-400/40 bg-brand-500/10 text-brand-200',
  warning: 'border-amber-500/40 bg-amber-500/10 text-amber-300',
};

export function Alert({
  variant = 'info',
  children,
}: {
  variant?: Variant;
  children: React.ReactNode;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: -8, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.3 }}
      className={`rounded-lg border px-3.5 py-2.5 text-sm ${styles[variant]}`}
      role="alert"
    >
      {children}
    </motion.div>
  );
}

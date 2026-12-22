import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

/** Small, consistent "back" affordance used on detail/sub pages. */
export function BackLink({ to, label }: { to: string; label: string }) {
  return (
    <Link
      to={to}
      className="inline-flex items-center gap-1.5 text-sm text-slate-400 transition-colors hover:text-slate-200"
    >
      <ArrowLeft className="h-4 w-4" strokeWidth={2} />
      {label}
    </Link>
  );
}

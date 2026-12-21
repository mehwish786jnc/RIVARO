import { Link } from 'react-router-dom';
import { Logo } from '@/components/Logo';

export function NotFoundPage() {
  return (
    <div className="grid min-h-screen place-items-center bg-ink-950 px-4">
      <div className="text-center">
        <div className="mb-6 flex justify-center">
          <Logo size="lg" />
        </div>
        <p className="text-6xl font-extrabold text-brand-400">404</p>
        <h1 className="mt-4 text-xl font-semibold text-white">Page not found</h1>
        <p className="mt-2 text-slate-400">That page doesn&apos;t exist or has moved.</p>
        <Link to="/" className="btn-primary mt-6">
          Back home
        </Link>
      </div>
    </div>
  );
}

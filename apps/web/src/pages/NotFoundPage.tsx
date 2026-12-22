import { Link } from 'react-router-dom';
import { Logo } from '@/components/Logo';
import { Atmosphere } from '@/components/Atmosphere';

export function NotFoundPage() {
  return (
    <div className="relative grid min-h-screen place-items-center px-4">
      <Atmosphere />
      <div className="relative text-center">
        <div className="mb-6 flex justify-center">
          <Logo size="lg" />
        </div>
        <p className="font-display text-7xl font-extrabold text-gradient">404</p>
        <h1 className="mt-4 text-xl font-semibold text-white">Page not found</h1>
        <p className="mt-2 text-slate-400">That page doesn&apos;t exist or has moved.</p>
        <Link to="/" className="btn-primary mt-6">
          Back home
        </Link>
      </div>
    </div>
  );
}

import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { LandingPage } from '@/pages/LandingPage';
import { AuthProvider } from '@/features/auth/AuthProvider';

// Hermetic: no real Supabase network calls in tests.
vi.mock('@/lib/supabase', () => ({
  supabase: {
    auth: {
      getSession: () => Promise.resolve({ data: { session: null } }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
    },
  },
}));

describe('Phase 1 — web foundation', () => {
  it('renders the landing hero with the brand promise', () => {
    render(
      <MemoryRouter>
        <AuthProvider>
          <LandingPage />
        </AuthProvider>
      </MemoryRouter>,
    );
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      /prove you're ready/i,
    );
    expect(screen.getByRole('link', { name: /start preparing free/i })).toBeInTheDocument();
  });
});

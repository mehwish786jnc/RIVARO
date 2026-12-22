import { describe, it, expect, vi, beforeAll } from 'vitest';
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

// The WebGL scene needs a GL context jsdom doesn't provide; stub it out. The
// reduced-motion path below avoids it anyway, but this keeps the test robust.
vi.mock('@/landing/canvas/SceneCanvas', () => ({ SceneCanvas: () => null }));

beforeAll(() => {
  // Force prefers-reduced-motion so the static fallback renders (no WebGL).
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: query.includes('reduce'),
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  }));
});

describe('Phase 1 — web foundation', () => {
  it('renders the landing with the brand promise and launch CTA', () => {
    render(
      <MemoryRouter>
        <AuthProvider>
          <LandingPage />
        </AuthProvider>
      </MemoryRouter>,
    );
    expect(
      screen.getByRole('heading', { name: /prove you['’]?re\s+ready/i }),
    ).toBeInTheDocument();
    expect(
      screen.getAllByRole('link', { name: /launch rivaro/i }).length,
    ).toBeGreaterThan(0);
  });
});

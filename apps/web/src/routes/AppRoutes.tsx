import { lazy, Suspense } from 'react';
import { Routes, Route } from 'react-router-dom';
import { ProtectedRoute, PublicOnlyRoute } from '@/components/ProtectedRoute';
import { AppLayout } from '@/components/AppLayout';
import { Spinner } from '@/components/Spinner';
import { LandingPage } from '@/pages/LandingPage';
import { LoginPage } from '@/pages/LoginPage';
import { SignupPage } from '@/pages/SignupPage';
import { ForgotPasswordPage } from '@/pages/ForgotPasswordPage';
import { ResetPasswordPage } from '@/pages/ResetPasswordPage';
import { AuthCallbackPage } from '@/pages/AuthCallbackPage';
import { JobDescriptionsPage } from '@/pages/JobDescriptionsPage';
import { JDUploadPage } from '@/pages/JDUploadPage';
import { JDDetailPage } from '@/pages/JDDetailPage';
import { RoadmapIndexPage } from '@/pages/RoadmapIndexPage';
import { RoadmapPage } from '@/pages/RoadmapPage';
import { TopicPage } from '@/pages/TopicPage';
import { AssessmentsIndexPage } from '@/pages/AssessmentsIndexPage';
import { AssessmentPage } from '@/pages/AssessmentPage';
import { ProfilePage } from '@/pages/ProfilePage';
import { NotFoundPage } from '@/pages/NotFoundPage';

// The dashboard pulls in Recharts; lazy-load it so that heavy charting code is
// split into its own chunk and never ships with the public landing bundle.
const DashboardPage = lazy(() =>
  import('@/pages/DashboardPage').then((m) => ({ default: m.DashboardPage })),
);

function LazyRoute({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<div className="card"><Spinner label="Loading…" /></div>}>{children}</Suspense>
  );
}

export function AppRoutes() {
  return (
    <Routes>
      {/* Public */}
      <Route path="/" element={<LandingPage />} />
      <Route
        path="/login"
        element={
          <PublicOnlyRoute>
            <LoginPage />
          </PublicOnlyRoute>
        }
      />
      <Route
        path="/signup"
        element={
          <PublicOnlyRoute>
            <SignupPage />
          </PublicOnlyRoute>
        }
      />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route path="/auth/callback" element={<AuthCallbackPage />} />

      {/* Authenticated (shared layout) */}
      <Route
        element={
          <ProtectedRoute>
            <AppLayout />
          </ProtectedRoute>
        }
      >
        <Route path="/dashboard" element={<LazyRoute><DashboardPage /></LazyRoute>} />
        <Route path="/jd" element={<JobDescriptionsPage />} />
        <Route path="/jd/new" element={<JDUploadPage />} />
        <Route path="/jd/:id" element={<JDDetailPage />} />
        <Route path="/jd/:id/roadmap" element={<RoadmapPage />} />
        <Route path="/roadmap" element={<RoadmapIndexPage />} />
        <Route path="/topics/:topicId" element={<TopicPage />} />
        <Route path="/topics/:topicId/assessment" element={<AssessmentPage />} />
        <Route path="/assessments" element={<AssessmentsIndexPage />} />
        <Route path="/profile" element={<ProfilePage />} />
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}

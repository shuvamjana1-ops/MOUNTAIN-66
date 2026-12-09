import React, { useEffect } from 'react';
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext.tsx';
import { PageSeo } from './components/shared/PageSeo.tsx';
import { GlobalEnhancements } from './components/layout/GlobalEnhancements.tsx';
import { LandingPage } from './pages/LandingPage.tsx';
import { AuthPage } from './pages/AuthPage.tsx';
import { OnboardingPage } from './pages/OnboardingPage.tsx';
import { DashboardPage } from './pages/DashboardPage.tsx';
import { MountainsPage } from './pages/MountainsPage.tsx';
import { HistoryPage } from './pages/HistoryPage.tsx';
import { AnalyticsPage } from './pages/AnalyticsPage.tsx';
import { SettingsPage } from './pages/SettingsPage.tsx';
import { PrivacyPage } from './pages/PrivacyPage.tsx';
import { NotFoundPage } from './pages/NotFoundPage.tsx';

const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const { profile, loading, enterDemoSandbox } = useAuth();
  const location = useLocation();

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (!loading && !profile && params.get('autostart') === '1') {
      enterDemoSandbox();
    }
  }, [loading, profile, location.search, enterDemoSandbox]);

  if (loading) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="min-h-screen bg-[#F5FBFF] text-[#17324D] flex flex-col items-center justify-center gap-3 text-[15px] font-medium"
      >
        <span
          aria-hidden="true"
          className="w-7 h-7 rounded-full border-2 border-[#287FC0] border-t-transparent animate-spin"
        />
        <span>Synchronizing MOUNTAIN 66 session...</span>
      </div>
    );
  }

  const params = new URLSearchParams(location.search);
  if (!profile && params.get('autostart') !== '1') {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
};

const LandingOrAutostart: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { enterDemoSandbox } = useAuth();

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (params.get('autostart') === '1') {
      enterDemoSandbox().then(() => {
        navigate('/dashboard?autostart=1', { replace: true });
      });
    }
  }, [location.search, enterDemoSandbox, navigate]);

  return <LandingPage />;
};

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <PageSeo />
        <GlobalEnhancements />
        <Routes>
          <Route path="/" element={<LandingOrAutostart />} />
          <Route path="/login" element={<AuthPage mode="login" />} />
          <Route path="/signup" element={<AuthPage mode="signup" />} />
          <Route path="/privacy" element={<PrivacyPage />} />
          <Route
            path="/onboarding"
            element={
              <ProtectedRoute>
                <OnboardingPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <DashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/mountains"
            element={
              <ProtectedRoute>
                <MountainsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/history/:challengeId"
            element={
              <ProtectedRoute>
                <HistoryPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/analytics/:challengeId"
            element={
              <ProtectedRoute>
                <AnalyticsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/settings"
            element={
              <ProtectedRoute>
                <SettingsPage />
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

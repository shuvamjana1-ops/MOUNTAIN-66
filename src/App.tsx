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
import { LandingPage } from './pages/LandingPage.tsx';
import { AuthPage } from './pages/AuthPage.tsx';
import { OnboardingPage } from './pages/OnboardingPage.tsx';
import { DashboardPage } from './pages/DashboardPage.tsx';
import { MountainsPage } from './pages/MountainsPage.tsx';
import { HistoryPage } from './pages/HistoryPage.tsx';
import { AnalyticsPage } from './pages/AnalyticsPage.tsx';
import { SettingsPage } from './pages/SettingsPage.tsx';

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
      <div className="min-h-screen bg-[#090E16] text-slate-300 flex items-center justify-center text-sm font-mono">
        Synchronizing MOUNTAIN 66 session...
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
        <Routes>
          <Route path="/" element={<LandingOrAutostart />} />
          <Route path="/login" element={<AuthPage mode="login" />} />
          <Route path="/signup" element={<AuthPage mode="signup" />} />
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
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

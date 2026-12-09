import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.tsx';

interface TopNavProps {
  activeChallengeId?: string | null;
}

export const TopNav: React.FC<TopNavProps> = ({ activeChallengeId }) => {
  const { profile, isDemoMode } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const historyPath = activeChallengeId
    ? `/history/${activeChallengeId}`
    : '/mountains';
  const analyticsPath = activeChallengeId
    ? `/analytics/${activeChallengeId}`
    : '/mountains';

  const isActive = (prefix: string) => location.pathname.startsWith(prefix);

  return (
    <>
      <header className="flex items-center justify-between gap-8 px-6 py-4 bg-[#0B121B] border-b border-slate-800/80">
        {/* Zone 1: Single text element wordmark */}
        <Link
          to={profile ? '/dashboard' : '/'}
          className="text-lg font-bold tracking-tight text-slate-100 whitespace-nowrap shrink-0"
        >
          MOUNTAIN 66
        </Link>

        {/* Zone 2: 5 concise single-line text navigation links */}
        {profile ? (
          <nav
            aria-label="Primary Navigation"
            className="flex items-center gap-5 md:gap-7 text-sm font-medium text-slate-400 overflow-x-auto"
          >
            <Link
              to="/dashboard"
              className={`transition-colors whitespace-nowrap shrink-0 ${
                isActive('/dashboard')
                  ? 'text-white underline underline-offset-8 decoration-emerald-500 decoration-2'
                  : 'hover:text-slate-100'
              }`}
            >
              Dashboard
            </Link>
            <Link
              to="/mountains"
              className={`transition-colors whitespace-nowrap shrink-0 ${
                isActive('/mountains')
                  ? 'text-white underline underline-offset-8 decoration-emerald-500 decoration-2'
                  : 'hover:text-slate-100'
              }`}
            >
              Mountains
            </Link>
            <Link
              to={historyPath}
              className={`transition-colors whitespace-nowrap shrink-0 ${
                isActive('/history')
                  ? 'text-white underline underline-offset-8 decoration-emerald-500 decoration-2'
                  : 'hover:text-slate-100'
              }`}
            >
              History
            </Link>
            <Link
              to={analyticsPath}
              className={`transition-colors whitespace-nowrap shrink-0 ${
                isActive('/analytics')
                  ? 'text-white underline underline-offset-8 decoration-emerald-500 decoration-2'
                  : 'hover:text-slate-100'
              }`}
            >
              Analytics
            </Link>
            <Link
              to="/settings"
              className={`transition-colors whitespace-nowrap shrink-0 ${
                isActive('/settings')
                  ? 'text-white underline underline-offset-8 decoration-emerald-500 decoration-2'
                  : 'hover:text-slate-100'
              }`}
            >
              Settings
            </Link>
          </nav>
        ) : (
          <nav
            aria-label="Landing Navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-400"
          >
            <a
              href="#how-it-works"
              className="hover:text-slate-100 transition-colors whitespace-nowrap shrink-0"
            >
              Mechanic
            </a>
            <a
              href="#three-states"
              className="hover:text-slate-100 transition-colors whitespace-nowrap shrink-0"
            >
              Day States
            </a>
            <a
              href="#terrain-preview"
              className="hover:text-slate-100 transition-colors whitespace-nowrap shrink-0"
            >
              3D Terrain
            </a>
            <Link
              to="/login"
              className="hover:text-slate-100 transition-colors whitespace-nowrap shrink-0"
            >
              Sign In
            </Link>
          </nav>
        )}

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center shrink-0">
          {profile ? (
            <button
              type="button"
              onClick={() => navigate('/onboarding')}
              className="px-4 py-2 text-xs font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              New Challenge
            </button>
          ) : (
            <button
              type="button"
              onClick={() => navigate('/signup')}
              className="px-4 py-2 text-xs font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Start Journey
            </button>
          )}
        </div>
      </header>

      {/* Honest Demo Sandbox Notice Banner (below Top Bar Contract) */}
      {profile && isDemoMode && (
        <div
          role="region"
          aria-label="Demo Sandbox Mode Notice"
          className="bg-[#111C28] border-b border-slate-800 px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-300"
        >
          <div>
            <strong className="text-amber-400 font-semibold">
              Demo Sandbox Mode:
            </strong>{' '}
            You are exploring a seeded 66-unit challenge stored in an isolated
            PostgreSQL sandbox profile. Sign in with Google for a personal
            authenticated account.
          </div>
          <Link
            to="/login"
            className="text-emerald-400 hover:text-emerald-300 font-medium underline underline-offset-4 whitespace-nowrap shrink-0"
          >
            Switch to Google Account
          </Link>
        </div>
      )}
    </>
  );
};

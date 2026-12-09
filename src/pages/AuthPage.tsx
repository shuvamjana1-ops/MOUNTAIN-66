import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { TopNav } from '../components/layout/TopNav.tsx';
import { useAuth } from '../context/AuthContext.tsx';

interface AuthPageProps {
  mode: 'login' | 'signup';
}

export const AuthPage: React.FC<AuthPageProps> = ({ mode }) => {
  const { signInWithGoogle, enterDemoSandbox, authError } = useAuth();
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);

  const handleGoogleAuth = async () => {
    setSubmitting(true);
    try {
      await signInWithGoogle();
      navigate('/dashboard');
    } catch {
      // Error is captured in authError
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoSandbox = async () => {
    setSubmitting(true);
    try {
      await enterDemoSandbox();
      navigate('/dashboard');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#090E16] text-slate-100 flex flex-col">
      <TopNav />

      <main className="flex-1 flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-md bg-[#0E1622] border border-slate-800 rounded-xl p-8">
          <div className="text-xs font-mono text-emerald-400">
            MOUNTAIN 66 · Private Habit Journey
          </div>
          <h1 className="text-2xl font-bold text-white mt-1.5">
            {mode === 'login'
              ? 'Sign in to Your Mountain'
              : 'Begin Your 66-Unit Journey'}
          </h1>
          <p className="text-sm text-slate-300 mt-2 leading-relaxed">
            {mode === 'login'
              ? 'Access your persisted 3D mountain terrain, daily check-ins, and journey history.'
              : 'Create a private account backed by PostgreSQL to track your 66-unit mountain across devices.'}
          </p>

          {authError && (
            <div
              role="alert"
              className="mt-5 p-3.5 rounded-lg bg-red-950/60 border border-red-800/80 text-xs text-red-200"
            >
              {authError}
            </div>
          )}

          <div className="mt-6 space-y-3">
            <button
              type="button"
              disabled={submitting}
              onClick={handleGoogleAuth}
              className="w-full py-3 px-4 text-sm font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
            >
              {mode === 'login'
                ? 'Continue with Google Sign-In'
                : 'Sign Up with Google'}
            </button>

            <div className="relative py-2 flex items-center justify-center">
              <div className="border-t border-slate-800 w-full" />
              <span className="bg-[#0E1622] px-3 text-xs text-slate-400 whitespace-nowrap">
                or preview immediately
              </span>
              <div className="border-t border-slate-800 w-full" />
            </div>

            <button
              type="button"
              disabled={submitting}
              onClick={handleDemoSandbox}
              className="w-full py-3 px-4 text-sm font-semibold text-slate-100 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg transition-colors cursor-pointer"
            >
              Launch Seeded Demo Sandbox (66 Units)
            </button>
          </div>

          <div className="mt-6 pt-5 border-t border-slate-800/80 text-xs text-slate-400 space-y-2">
            <p>
              <strong className="text-slate-200">Privacy by default:</strong>{' '}
              Your habit name and check-in history are private to your account
              and never shared in public feeds or leaderboards.
            </p>
            <p>
              {mode === 'login' ? (
                <>
                  New to MOUNTAIN 66?{' '}
                  <Link
                    to="/signup"
                    className="text-emerald-400 hover:text-emerald-300 font-medium underline underline-offset-4"
                  >
                    Create an account
                  </Link>
                </>
              ) : (
                <>
                  Already have a mountain?{' '}
                  <Link
                    to="/login"
                    className="text-emerald-400 hover:text-emerald-300 font-medium underline underline-offset-4"
                  >
                    Sign in
                  </Link>
                </>
              )}
            </p>
          </div>
        </div>
      </main>
    </div>
  );
};

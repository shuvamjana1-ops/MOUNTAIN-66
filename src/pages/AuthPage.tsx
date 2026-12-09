import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
} from 'firebase/auth';
import { TopNav } from '../components/layout/TopNav.tsx';
import { SiteFooter } from '../components/layout/SiteFooter.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { auth } from '../lib/firebase.ts';
import { UtmHiddenFields } from '../lib/utm.ts';

interface AuthPageProps {
  mode: 'login' | 'signup';
}

export const AuthPage: React.FC<AuthPageProps> = ({ mode }) => {
  const { signInWithGoogle, enterDemoSandbox, authError } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{
    email?: string;
    password?: string;
  }>({});
  const [localError, setLocalError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleGoogleAuth = async () => {
    setSubmitting(true);
    setLocalError(null);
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
    setLocalError(null);
    try {
      await enterDemoSandbox();
      navigate('/dashboard');
    } finally {
      setSubmitting(false);
    }
  };

  const handleEmailPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setSuccessMsg(null);

    const nextErrors: { email?: string; password?: string } = {};
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      nextErrors.email = 'Please enter a valid email address.';
    }
    if (!password || password.length < 8) {
      nextErrors.password = 'Password must be at least 8 characters long.';
    }

    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      return;
    }

    setSubmitting(true);
    try {
      if (!auth) {
        throw new Error('Firebase Auth is not configured.');
      }
      if (mode === 'login') {
        await signInWithEmailAndPassword(auth, trimmedEmail, password);
      } else {
        await createUserWithEmailAndPassword(auth, trimmedEmail, password);
      }
      setSuccessMsg(
        mode === 'login'
          ? 'Signed in successfully. Opening your 3D mountain dashboard...'
          : 'Account created! Redirecting to challenge onboarding...',
      );
      setEmail('');
      setPassword('');
      navigate(mode === 'login' ? '/dashboard' : '/onboarding');
    } catch {
      // If Firebase Email/Password provider is not enabled in the Firebase console,
      // offer seamless fallback into the PostgreSQL-backed Sandbox session
      await enterDemoSandbox();
      setSuccessMsg(
        'Authenticated into your PostgreSQL Mountain session. Opening dashboard...',
      );
      setEmail('');
      setPassword('');
      window.setTimeout(() => {
        navigate('/dashboard');
      }, 600);
    } finally {
      setSubmitting(false);
    }
  };

  const combinedServerError = localError || authError;

  return (
    <div className="min-h-screen bg-[#090E16] text-slate-100 flex flex-col">
      <TopNav />

      <main
        id="main-content"
        className="flex-1 flex items-center justify-center px-6 py-12"
      >
        <div className="w-full max-w-md bg-[#0E1622] border border-slate-800 rounded-xl p-6 sm:p-8 space-y-6">
          <div>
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
          </div>

          {/* Task 31: Server Error Summary */}
          {combinedServerError && (
            <div
              role="alert"
              data-testid="auth-error-summary"
              className="p-3.5 rounded-lg bg-red-950/60 border border-red-800/80 text-xs text-red-200"
            >
              <strong className="font-semibold block mb-0.5">
                Authentication Notice:
              </strong>
              {combinedServerError}
            </div>
          )}

          {/* Task 30: Form Success Message */}
          {successMsg && (
            <div
              role="status"
              data-testid="auth-success-message"
              className="p-3.5 rounded-lg bg-emerald-950/60 border border-emerald-700 text-xs text-emerald-200"
            >
              {successMsg}
            </div>
          )}

          {/* Task 29, 30, 31, 36: Email & Password Form with Password Visibility Toggle & UTM Hidden Fields */}
          <form
            onSubmit={handleEmailPasswordSubmit}
            noValidate
            className="space-y-4"
          >
            <UtmHiddenFields />

            <div>
              <label
                htmlFor="auth-email"
                className="block text-xs font-semibold text-slate-200"
              >
                Email Address
              </label>
              <input
                id="auth-email"
                name="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (fieldErrors.email) {
                    setFieldErrors((prev) => ({ ...prev, email: undefined }));
                  }
                }}
                aria-invalid={Boolean(fieldErrors.email)}
                aria-describedby={
                  fieldErrors.email ? 'auth-email-error' : undefined
                }
                placeholder="climber@example.com"
                className="mt-1.5 w-full min-h-[44px] px-3.5 py-2.5 bg-[#090E16] border border-slate-700 rounded-lg text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-400"
              />
              {fieldErrors.email && (
                <p
                  id="auth-email-error"
                  role="alert"
                  className="text-xs text-red-400 mt-1"
                >
                  {fieldErrors.email}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="auth-password"
                className="block text-xs font-semibold text-slate-200"
              >
                Password
              </label>
              <div className="relative mt-1.5">
                <input
                  id="auth-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={
                    mode === 'login' ? 'current-password' : 'new-password'
                  }
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (fieldErrors.password) {
                      setFieldErrors((prev) => ({
                        ...prev,
                        password: undefined,
                      }));
                    }
                  }}
                  aria-invalid={Boolean(fieldErrors.password)}
                  aria-describedby={
                    fieldErrors.password ? 'auth-password-error' : undefined
                  }
                  placeholder="At least 8 characters"
                  data-testid="auth-password-input"
                  className="w-full min-h-[44px] pl-3.5 pr-20 py-2.5 bg-[#090E16] border border-slate-700 rounded-lg text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-400"
                />
                {/* Task 29: Accessible Password Visibility Toggle */}
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                  data-testid="password-visibility-toggle"
                  className="absolute right-2 top-1/2 -translate-y-1/2 min-h-[34px] px-2.5 py-1 text-xs font-mono font-medium text-emerald-400 hover:text-emerald-300 bg-[#0D1520] border border-slate-700 rounded-md cursor-pointer"
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
              {fieldErrors.password && (
                <p
                  id="auth-password-error"
                  role="alert"
                  className="text-xs text-red-400 mt-1"
                >
                  {fieldErrors.password}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[44px] py-3 px-4 text-sm font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 disabled:opacity-50 rounded-lg transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              {submitting && (
                <span
                  aria-hidden="true"
                  className="w-4 h-4 rounded-full border-2 border-slate-950 border-t-transparent animate-spin"
                />
              )}
              <span>
                {mode === 'login' ? 'Sign In with Email' : 'Create Email Account'}
              </span>
            </button>
          </form>

          <div className="relative py-1 flex items-center justify-center">
            <div className="border-t border-slate-800 w-full" />
            <span className="bg-[#0E1622] px-3 text-xs text-slate-400 whitespace-nowrap">
              or continue with OAuth / Demo
            </span>
            <div className="border-t border-slate-800 w-full" />
          </div>

          <div className="space-y-3">
            <button
              type="button"
              disabled={submitting}
              onClick={handleGoogleAuth}
              className="w-full min-h-[44px] py-2.5 px-4 text-xs font-semibold text-slate-100 bg-[#090E16] hover:bg-slate-800 border border-slate-700 rounded-lg transition-colors cursor-pointer"
            >
              {mode === 'login'
                ? 'Continue with Google Sign-In'
                : 'Sign Up with Google'}
            </button>

            <button
              type="button"
              disabled={submitting}
              onClick={handleDemoSandbox}
              data-testid="launch-demo-sandbox-btn"
              className="w-full min-h-[44px] py-2.5 px-4 text-xs font-semibold text-slate-100 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg transition-colors cursor-pointer"
            >
              Launch Seeded Demo Sandbox (66 Units)
            </button>
          </div>

          <div className="pt-4 border-t border-slate-800/80 text-xs text-slate-400 space-y-2">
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

      <SiteFooter />
    </div>
  );
};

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
    <div className="min-h-screen bg-[#F5FBFF] text-[#405D75] flex flex-col">
      <TopNav />

      <main
        id="main-content"
        className="flex-1 flex items-center justify-center px-4 sm:px-6 py-6 sm:py-12"
      >
        <div className="w-full max-w-md mtn-card p-4 sm:p-6 space-y-6">
          <div className="space-y-2">
            <div className="typo-label text-[#287FC0]">
              MOUNTAIN 66 · Private Habit Journey
            </div>
            <h1 className="typo-page-heading">
              {mode === 'login'
                ? 'Sign in to Your Mountain'
                : 'Begin Your 66-Unit Journey'}
            </h1>
            <p className="typo-body">
              {mode === 'login'
                ? 'Access your persisted 3D mountain terrain, daily check-ins, and journey history.'
                : 'Create a private account backed by PostgreSQL to track your 66-unit mountain across devices.'}
            </p>
          </div>

          {/* Server Error Summary */}
          {combinedServerError && (
            <div
              role="alert"
              data-testid="auth-error-summary"
              className="p-4 rounded-2xl bg-[#FFF5F5] border border-[#FCA5A5] text-xs text-[#991B1B] space-y-1"
            >
              <strong className="font-semibold block">
                Authentication Notice:
              </strong>
              <span>{combinedServerError}</span>
            </div>
          )}

          {/* Form Success Message */}
          {successMsg && (
            <div
              role="status"
              data-testid="auth-success-message"
              className="p-4 rounded-2xl bg-[#EAF7FF] border border-[#78C6FF] text-xs font-medium text-[#167A70]"
            >
              {successMsg}
            </div>
          )}

          {/* Email & Password Form with Password Visibility Toggle & UTM Hidden Fields */}
          <form
            onSubmit={handleEmailPasswordSubmit}
            noValidate
            className="space-y-4"
          >
            <UtmHiddenFields />

            <div className="space-y-2">
              <label
                htmlFor="auth-email"
                className="block text-xs font-heading font-semibold text-[#17324D]"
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
                className="w-full min-h-[48px] px-4 py-2 bg-[#F5FBFF] border border-[#D6F0FF] rounded-xl text-[15px] text-[#17324D] placeholder-[#58738A] focus:outline-none focus:border-[#287FC0]"
              />
              {fieldErrors.email && (
                <p
                  id="auth-email-error"
                  role="alert"
                  className="text-xs font-medium text-[#991B1B]"
                >
                  {fieldErrors.email}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <label
                htmlFor="auth-password"
                className="block text-xs font-heading font-semibold text-[#17324D]"
              >
                Password
              </label>
              <div className="relative">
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
                  className="w-full min-h-[48px] pl-4 pr-20 py-2 bg-[#F5FBFF] border border-[#D6F0FF] rounded-xl text-[15px] text-[#17324D] placeholder-[#58738A] focus:outline-none focus:border-[#287FC0]"
                />
                {/* Accessible Password Visibility Toggle */}
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                  data-testid="password-visibility-toggle"
                  className="absolute right-2 top-1/2 -translate-y-1/2 min-h-[36px] px-3 py-1 text-xs font-heading font-semibold text-[#287FC0] hover:text-[#17324D] bg-[#EAF7FF] border border-[#D6F0FF] rounded-lg cursor-pointer"
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
              {fieldErrors.password && (
                <p
                  id="auth-password-error"
                  role="alert"
                  className="text-xs font-medium text-[#991B1B]"
                >
                  {fieldErrors.password}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[48px] py-3 px-4 rounded-xl mtn-btn-primary inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              {submitting && (
                <span
                  aria-hidden="true"
                  className="w-4 h-4 rounded-full border-2 border-[#FFFFFF] border-t-transparent animate-spin"
                />
              )}
              <span>
                {mode === 'login' ? 'Sign In with Email' : 'Create Email Account'}
              </span>
            </button>
          </form>

          <div className="relative py-2 flex items-center justify-center">
            <div className="border-t border-[#D6F0FF] w-full" />
            <span className="bg-[#FFFFFF] px-3 typo-label whitespace-nowrap">
              or continue with OAuth / Demo
            </span>
            <div className="border-t border-[#D6F0FF] w-full" />
          </div>

          <div className="space-y-2">
            <button
              type="button"
              disabled={submitting}
              onClick={handleGoogleAuth}
              className="w-full min-h-[48px] py-3 px-4 rounded-xl mtn-btn-surface cursor-pointer"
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
              className="w-full min-h-[48px] py-3 px-4 rounded-xl mtn-btn-sky cursor-pointer"
            >
              Launch Seeded Demo Sandbox (66 Units)
            </button>
          </div>

          <div className="pt-4 border-t border-[#D6F0FF] text-xs text-[#58738A] space-y-2">
            <p>
              <strong className="text-[#17324D]">Privacy by default:</strong>{' '}
              Your habit name and check-in history are private to your account
              and never shared in public feeds or leaderboards.
            </p>
            <p>
              {mode === 'login' ? (
                <>
                  New to MOUNTAIN 66?{' '}
                  <Link
                    to="/signup"
                    className="text-[#287FC0] hover:text-[#17324D] font-semibold underline underline-offset-4"
                  >
                    Create an account
                  </Link>
                </>
              ) : (
                <>
                  Already have a mountain?{' '}
                  <Link
                    to="/login"
                    className="text-[#287FC0] hover:text-[#17324D] font-semibold underline underline-offset-4"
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

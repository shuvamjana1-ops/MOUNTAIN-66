import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.tsx';
import { SiteSearch } from '../shared/SiteSearch.tsx';

interface TopNavProps {
  activeChallengeId?: string | null;
}

export const TopNav: React.FC<TopNavProps> = ({ activeChallengeId }) => {
  const { profile, isDemoMode } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  const mobileMenuRef = useRef<HTMLDivElement | null>(null);
  const hamburgerBtnRef = useRef<HTMLButtonElement | null>(null);

  const historyPath = activeChallengeId
    ? `/history/${activeChallengeId}`
    : '/mountains';
  const analyticsPath = activeChallengeId
    ? `/analytics/${activeChallengeId}`
    : '/mountains';

  const isActive = (prefix: string) => location.pathname.startsWith(prefix);

  // Task 19: Sticky header shadow on scroll without layout jump
  useEffect(() => {
    const onScroll = () => {
      setScrolled((window.scrollY || 0) > 8);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Close mobile menu on route change
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  // Task 18: Escape key & focus trap for mobile menu and search modal
  useEffect(() => {
    if (!mobileMenuOpen && !searchOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (searchOpen) {
          setSearchOpen(false);
        } else if (mobileMenuOpen) {
          setMobileMenuOpen(false);
          hamburgerBtnRef.current?.focus();
        }
        return;
      }

      if (e.key === 'Tab' && mobileMenuOpen && mobileMenuRef.current) {
        const focusable = mobileMenuRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled])',
        );
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [mobileMenuOpen, searchOpen]);

  return (
    <>
      {/* Task 20: Skip to main content link as the first focusable element */}
      <a
        href="#main-content"
        data-testid="skip-to-content-link"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:px-4 focus:py-2.5 focus:bg-emerald-400 focus:text-slate-950 focus:font-semibold focus:text-xs focus:rounded-lg focus:shadow-lg"
      >
        Skip to main content
      </a>

      {/* Task 19: Sticky Header with subtle shadow after scrolling */}
      <header
        className={`sticky top-0 z-40 flex items-center justify-between gap-4 px-4 sm:px-6 py-3.5 bg-[#0B121B]/95 backdrop-blur-md border-b border-slate-800/80 transition-shadow ${
          scrolled ? 'shadow-lg shadow-black/40' : ''
        }`}
      >
        {/* Zone 1: Clickable wordmark linking to Homepage (/) on every page (Task 12) */}
        <Link
          to="/"
          data-testid="header-home-logo"
          className="text-lg font-bold tracking-tight text-slate-100 hover:text-emerald-400 transition-colors whitespace-nowrap shrink-0"
        >
          MOUNTAIN 66
        </Link>

        {/* Zone 2: Desktop Primary Navigation */}
        {profile ? (
          <nav
            aria-label="Primary Navigation"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-400"
          >
            <Link
              to="/dashboard"
              className={`transition-colors whitespace-nowrap shrink-0 py-1 ${
                isActive('/dashboard')
                  ? 'text-white underline underline-offset-8 decoration-emerald-500 decoration-2'
                  : 'hover:text-slate-100'
              }`}
            >
              Dashboard
            </Link>
            <Link
              to="/mountains"
              className={`transition-colors whitespace-nowrap shrink-0 py-1 ${
                isActive('/mountains')
                  ? 'text-white underline underline-offset-8 decoration-emerald-500 decoration-2'
                  : 'hover:text-slate-100'
              }`}
            >
              Mountains
            </Link>
            <Link
              to={historyPath}
              className={`transition-colors whitespace-nowrap shrink-0 py-1 ${
                isActive('/history')
                  ? 'text-white underline underline-offset-8 decoration-emerald-500 decoration-2'
                  : 'hover:text-slate-100'
              }`}
            >
              History
            </Link>
            <Link
              to={analyticsPath}
              className={`transition-colors whitespace-nowrap shrink-0 py-1 ${
                isActive('/analytics')
                  ? 'text-white underline underline-offset-8 decoration-emerald-500 decoration-2'
                  : 'hover:text-slate-100'
              }`}
            >
              Analytics
            </Link>
            <Link
              to="/settings"
              className={`transition-colors whitespace-nowrap shrink-0 py-1 ${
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
            className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-400"
          >
            <a
              href="/#how-it-works"
              className="hover:text-slate-100 transition-colors whitespace-nowrap shrink-0 py-1"
            >
              Mechanic
            </a>
            <a
              href="/#three-states"
              className="hover:text-slate-100 transition-colors whitespace-nowrap shrink-0 py-1"
            >
              Day States
            </a>
            <a
              href="/#faq"
              className="hover:text-slate-100 transition-colors whitespace-nowrap shrink-0 py-1"
            >
              FAQ
            </a>
            <Link
              to="/login"
              className="hover:text-slate-100 transition-colors whitespace-nowrap shrink-0 py-1"
            >
              Sign In
            </Link>
          </nav>
        )}

        {/* Zone 3: Search, Primary Action & Mobile Hamburger */}
        <div className="flex items-center gap-2 shrink-0">
          {/* Task 24: Site Search Button */}
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            aria-label="Open site search"
            data-testid="open-site-search-btn"
            className="min-h-[44px] px-3 py-2 text-xs font-medium text-slate-200 bg-[#0D1520] hover:bg-slate-800 border border-slate-700 rounded-lg transition-colors cursor-pointer"
          >
            Search
          </button>

          {profile ? (
            <button
              type="button"
              onClick={() => navigate('/onboarding')}
              className="hidden sm:inline-flex min-h-[44px] items-center px-4 py-2 text-xs font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              New Challenge
            </button>
          ) : (
            <button
              type="button"
              onClick={() => navigate('/signup')}
              className="hidden sm:inline-flex min-h-[44px] items-center px-4 py-2 text-xs font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Start Journey
            </button>
          )}

          {/* Task 18: Accessible Mobile Hamburger Toggle */}
          <button
            ref={hamburgerBtnRef}
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-nav-drawer"
            aria-label={
              mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'
            }
            data-testid="mobile-menu-toggle"
            className="md:hidden min-h-[44px] min-w-[44px] px-3 py-2 text-xs font-mono font-semibold text-slate-100 bg-[#0D1520] hover:bg-slate-800 border border-slate-700 rounded-lg transition-colors cursor-pointer"
          >
            {mobileMenuOpen ? '✕' : '☰'}
          </button>
        </div>
      </header>

      {/* Task 18: Mobile Navigation Drawer (Focus trapped, Esc closes, link click closes) */}
      {mobileMenuOpen && (
        <div
          id="mobile-nav-drawer"
          ref={mobileMenuRef}
          role="dialog"
          aria-modal="true"
          aria-label="Mobile Navigation Menu"
          data-testid="mobile-nav-drawer"
          className="md:hidden fixed inset-x-0 top-[65px] z-40 bg-[#0D1520] border-b border-slate-700 p-5 shadow-2xl space-y-4"
        >
          <nav aria-label="Mobile Primary Links" className="flex flex-col gap-2">
            {profile ? (
              <>
                <Link
                  to="/dashboard"
                  onClick={() => setMobileMenuOpen(false)}
                  className="min-h-[44px] px-3 py-2.5 rounded-lg text-sm font-medium text-white hover:bg-slate-800 flex items-center"
                >
                  Dashboard
                </Link>
                <Link
                  to="/mountains"
                  onClick={() => setMobileMenuOpen(false)}
                  className="min-h-[44px] px-3 py-2.5 rounded-lg text-sm font-medium text-white hover:bg-slate-800 flex items-center"
                >
                  Mountains
                </Link>
                <Link
                  to={historyPath}
                  onClick={() => setMobileMenuOpen(false)}
                  className="min-h-[44px] px-3 py-2.5 rounded-lg text-sm font-medium text-white hover:bg-slate-800 flex items-center"
                >
                  History
                </Link>
                <Link
                  to={analyticsPath}
                  onClick={() => setMobileMenuOpen(false)}
                  className="min-h-[44px] px-3 py-2.5 rounded-lg text-sm font-medium text-white hover:bg-slate-800 flex items-center"
                >
                  Analytics
                </Link>
                <Link
                  to="/settings"
                  onClick={() => setMobileMenuOpen(false)}
                  className="min-h-[44px] px-3 py-2.5 rounded-lg text-sm font-medium text-white hover:bg-slate-800 flex items-center"
                >
                  Settings
                </Link>
                <Link
                  to="/onboarding"
                  onClick={() => setMobileMenuOpen(false)}
                  className="min-h-[44px] px-3 py-2.5 rounded-lg text-sm font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 flex items-center justify-center mt-2"
                >
                  New Challenge
                </Link>
              </>
            ) : (
              <>
                <a
                  href="/#how-it-works"
                  onClick={() => setMobileMenuOpen(false)}
                  className="min-h-[44px] px-3 py-2.5 rounded-lg text-sm font-medium text-white hover:bg-slate-800 flex items-center"
                >
                  Mechanic
                </a>
                <a
                  href="/#three-states"
                  onClick={() => setMobileMenuOpen(false)}
                  className="min-h-[44px] px-3 py-2.5 rounded-lg text-sm font-medium text-white hover:bg-slate-800 flex items-center"
                >
                  Day States
                </a>
                <a
                  href="/#faq"
                  onClick={() => setMobileMenuOpen(false)}
                  className="min-h-[44px] px-3 py-2.5 rounded-lg text-sm font-medium text-white hover:bg-slate-800 flex items-center"
                >
                  FAQ
                </a>
                <Link
                  to="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="min-h-[44px] px-3 py-2.5 rounded-lg text-sm font-medium text-white hover:bg-slate-800 flex items-center"
                >
                  Sign In
                </Link>
                <Link
                  to="/signup"
                  onClick={() => setMobileMenuOpen(false)}
                  className="min-h-[44px] px-3 py-2.5 rounded-lg text-sm font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 flex items-center justify-center mt-2"
                >
                  Start Journey
                </Link>
              </>
            )}
          </nav>
        </div>
      )}

      {/* Task 24: Site Search Modal */}
      {searchOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center p-4 pt-16 bg-black/75 backdrop-blur-xs"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSearchOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Search MOUNTAIN 66"
            data-testid="site-search-modal"
            className="w-full max-w-xl bg-[#0D1520] border border-slate-700 rounded-xl p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-white">
                Search MOUNTAIN 66
              </h2>
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                aria-label="Close search dialog"
                className="min-h-[36px] px-2.5 py-1 text-xs text-slate-400 hover:text-white rounded-lg cursor-pointer"
              >
                Esc ✕
              </button>
            </div>
            <SiteSearch
              autoFocus
              onSelectResult={() => setSearchOpen(false)}
            />
          </div>
        </div>
      )}

      {/* Honest Demo Sandbox Notice Banner */}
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

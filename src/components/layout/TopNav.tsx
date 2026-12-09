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

  // Sticky header shadow on scroll without layout jump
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

  // Escape key & focus trap for mobile menu and search modal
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

  const homeActive =
    location.pathname === '/' || location.pathname.startsWith('/dashboard');
  const mountainsActive =
    location.pathname.startsWith('/mountains') ||
    location.pathname.startsWith('/onboarding');
  const journeyActive =
    location.pathname.startsWith('/history') ||
    location.pathname.startsWith('/analytics');
  const profileActive =
    location.pathname.startsWith('/settings') ||
    location.pathname.startsWith('/login') ||
    location.pathname.startsWith('/signup');

  return (
    <>
      {/* Skip to main content link as the first focusable element */}
      <a
        href="#main-content"
        data-testid="skip-to-content-link"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:px-4 focus:py-2 focus:bg-[#287FC0] focus:text-[#FFFFFF] focus:font-semibold focus:text-sm focus:rounded-xl focus:shadow-lg"
      >
        Skip to main content
      </a>

      {/* Sticky Header with frosted Ice/Snow White glass */}
      <header
        className={`sticky top-0 z-40 flex items-center justify-between gap-4 sm:gap-8 px-4 sm:px-6 py-2 bg-[#F5FBFF]/92 backdrop-blur-md border-b border-[#D6F0FF] transition-shadow ${
          scrolled ? 'shadow-md shadow-[#17324D]/5' : ''
        }`}
      >
        {/* Zone 1: Clickable wordmark linking to Homepage (/) */}
        <Link
          to="/"
          data-testid="header-home-logo"
          className="font-heading text-lg font-extrabold tracking-tight text-[#17324D] hover:text-[#287FC0] transition-colors whitespace-nowrap shrink-0"
        >
          MOUNTAIN 66
        </Link>

        {/* Zone 2: Desktop Primary Navigation */}
        {profile ? (
          <nav
            aria-label="Primary Navigation"
            className="hidden md:flex items-center gap-6 text-[15px] font-medium text-[#58738A]"
          >
            <Link
              to="/dashboard"
              className={`transition-colors whitespace-nowrap shrink-0 py-1 ${
                isActive('/dashboard')
                  ? 'text-[#17324D] font-semibold underline underline-offset-8 decoration-[#287FC0] decoration-2'
                  : 'hover:text-[#17324D]'
              }`}
            >
              Dashboard
            </Link>
            <Link
              to="/mountains"
              className={`transition-colors whitespace-nowrap shrink-0 py-1 ${
                isActive('/mountains')
                  ? 'text-[#17324D] font-semibold underline underline-offset-8 decoration-[#287FC0] decoration-2'
                  : 'hover:text-[#17324D]'
              }`}
            >
              My Mountains
            </Link>
            <Link
              to={historyPath}
              className={`transition-colors whitespace-nowrap shrink-0 py-1 ${
                isActive('/history')
                  ? 'text-[#17324D] font-semibold underline underline-offset-8 decoration-[#287FC0] decoration-2'
                  : 'hover:text-[#17324D]'
              }`}
            >
              Journey
            </Link>
            <Link
              to={analyticsPath}
              className={`transition-colors whitespace-nowrap shrink-0 py-1 ${
                isActive('/analytics')
                  ? 'text-[#17324D] font-semibold underline underline-offset-8 decoration-[#287FC0] decoration-2'
                  : 'hover:text-[#17324D]'
              }`}
            >
              Analytics
            </Link>
            <Link
              to="/settings"
              className={`transition-colors whitespace-nowrap shrink-0 py-1 ${
                isActive('/settings')
                  ? 'text-[#17324D] font-semibold underline underline-offset-8 decoration-[#287FC0] decoration-2'
                  : 'hover:text-[#17324D]'
              }`}
            >
              Profile
            </Link>
          </nav>
        ) : (
          <nav
            aria-label="Landing Navigation"
            className="hidden md:flex items-center gap-6 text-[15px] font-medium text-[#58738A]"
          >
            <a
              href="/#how-it-works"
              className="hover:text-[#17324D] transition-colors whitespace-nowrap shrink-0 py-1"
            >
              How It Works
            </a>
            <a
              href="/#three-states"
              className="hover:text-[#17324D] transition-colors whitespace-nowrap shrink-0 py-1"
            >
              Day States
            </a>
            <a
              href="/#faq"
              className="hover:text-[#17324D] transition-colors whitespace-nowrap shrink-0 py-1"
            >
              FAQ
            </a>
            <Link
              to="/login"
              className="hover:text-[#17324D] transition-colors whitespace-nowrap shrink-0 py-1"
            >
              Sign In
            </Link>
          </nav>
        )}

        {/* Zone 3: Search, Primary Action & Mobile Hamburger */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            aria-label="Open site search"
            data-testid="open-site-search-btn"
            className="min-h-[48px] px-4 py-2 text-sm font-semibold text-[#17324D] bg-[#EAF7FF] hover:bg-[#BCE7FF] border border-[#D6F0FF] rounded-xl transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            Search
          </button>

          {profile ? (
            <button
              type="button"
              onClick={() => navigate('/onboarding')}
              className="hidden sm:inline-flex min-h-[48px] items-center px-4 py-2 rounded-xl mtn-btn-primary whitespace-nowrap shrink-0 cursor-pointer"
            >
              New Challenge
            </button>
          ) : (
            <button
              type="button"
              onClick={() => navigate('/signup')}
              className="hidden sm:inline-flex min-h-[48px] items-center px-4 py-2 rounded-xl mtn-btn-primary whitespace-nowrap shrink-0 cursor-pointer"
            >
              Start Your Journey
            </button>
          )}

          {/* Accessible Mobile Hamburger Toggle (48px touch target) */}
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
            className="md:hidden min-h-[48px] min-w-[48px] px-3 py-2 text-sm font-semibold text-[#17324D] bg-[#EAF7FF] hover:bg-[#BCE7FF] border border-[#D6F0FF] rounded-xl transition-colors cursor-pointer flex items-center justify-center"
          >
            {mobileMenuOpen ? '✕' : '☰'}
          </button>
        </div>
      </header>

      {/* Mobile Navigation Drawer (Focus trapped, Esc closes, link click closes) */}
      {mobileMenuOpen && (
        <div
          id="mobile-nav-drawer"
          ref={mobileMenuRef}
          role="dialog"
          aria-modal="true"
          aria-label="Mobile Navigation Menu"
          data-testid="mobile-nav-drawer"
          className="md:hidden fixed inset-x-0 top-[64px] z-40 bg-[#FFFFFF] border-b border-[#D6F0FF] p-4 shadow-xl space-y-2"
        >
          <nav aria-label="Mobile Primary Links" className="flex flex-col gap-2">
            {profile ? (
              <>
                <Link
                  to="/dashboard"
                  onClick={() => setMobileMenuOpen(false)}
                  className="min-h-[48px] px-4 py-2 rounded-xl text-sm font-semibold text-[#17324D] hover:bg-[#EAF7FF] flex items-center"
                >
                  Dashboard
                </Link>
                <Link
                  to="/mountains"
                  onClick={() => setMobileMenuOpen(false)}
                  className="min-h-[48px] px-4 py-2 rounded-xl text-sm font-semibold text-[#17324D] hover:bg-[#EAF7FF] flex items-center"
                >
                  My Mountains
                </Link>
                <Link
                  to={historyPath}
                  onClick={() => setMobileMenuOpen(false)}
                  className="min-h-[48px] px-4 py-2 rounded-xl text-sm font-semibold text-[#17324D] hover:bg-[#EAF7FF] flex items-center"
                >
                  Journey History
                </Link>
                <Link
                  to={analyticsPath}
                  onClick={() => setMobileMenuOpen(false)}
                  className="min-h-[48px] px-4 py-2 rounded-xl text-sm font-semibold text-[#17324D] hover:bg-[#EAF7FF] flex items-center"
                >
                  Analytics
                </Link>
                <Link
                  to="/settings"
                  onClick={() => setMobileMenuOpen(false)}
                  className="min-h-[48px] px-4 py-2 rounded-xl text-sm font-semibold text-[#17324D] hover:bg-[#EAF7FF] flex items-center"
                >
                  Profile & Settings
                </Link>
                <Link
                  to="/onboarding"
                  onClick={() => setMobileMenuOpen(false)}
                  className="min-h-[48px] px-4 py-2 rounded-xl mtn-btn-primary flex items-center justify-center"
                >
                  New Challenge
                </Link>
              </>
            ) : (
              <>
                <a
                  href="/#how-it-works"
                  onClick={() => setMobileMenuOpen(false)}
                  className="min-h-[48px] px-4 py-2 rounded-xl text-sm font-semibold text-[#17324D] hover:bg-[#EAF7FF] flex items-center"
                >
                  How It Works
                </a>
                <a
                  href="/#three-states"
                  onClick={() => setMobileMenuOpen(false)}
                  className="min-h-[48px] px-4 py-2 rounded-xl text-sm font-semibold text-[#17324D] hover:bg-[#EAF7FF] flex items-center"
                >
                  Day States
                </a>
                <a
                  href="/#faq"
                  onClick={() => setMobileMenuOpen(false)}
                  className="min-h-[48px] px-4 py-2 rounded-xl text-sm font-semibold text-[#17324D] hover:bg-[#EAF7FF] flex items-center"
                >
                  FAQ
                </a>
                <Link
                  to="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="min-h-[48px] px-4 py-2 rounded-xl text-sm font-semibold text-[#17324D] hover:bg-[#EAF7FF] flex items-center"
                >
                  Sign In
                </Link>
                <Link
                  to="/signup"
                  onClick={() => setMobileMenuOpen(false)}
                  className="min-h-[48px] px-4 py-2 rounded-xl mtn-btn-primary flex items-center justify-center"
                >
                  Start Your Journey
                </Link>
              </>
            )}
          </nav>
        </div>
      )}

      {/* Site Search Modal */}
      {searchOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center p-4 pt-16 bg-[#17324D]/45 backdrop-blur-xs"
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
            className="w-full max-w-xl bg-[#FFFFFF] border border-[#D6F0FF] rounded-2xl p-4 sm:p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="typo-card-heading">
                Search MOUNTAIN 66
              </h2>
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                aria-label="Close search dialog"
                className="min-h-[48px] px-3 py-2 text-xs font-semibold text-[#58738A] hover:text-[#17324D] hover:bg-[#EAF7FF] rounded-xl cursor-pointer"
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
          className="bg-[#EAF7FF] border-b border-[#D6F0FF] px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[#405D75]"
        >
          <div>
            <strong className="text-[#17324D] font-semibold">
              Demo Sandbox Mode:
            </strong>{' '}
            Exploring a seeded 66-unit challenge in an isolated PostgreSQL sandbox profile.
          </div>
          <Link
            to="/login"
            className="text-[#287FC0] hover:text-[#17324D] font-semibold underline underline-offset-4 whitespace-nowrap shrink-0"
          >
            Switch to Google Account
          </Link>
        </div>
      )}

      {/* Rule 5 & Mobile Navigation: Fixed Thumb-Friendly Bottom Navigation Bar */}
      <nav
        aria-label="Mobile Bottom Navigation"
        data-testid="mobile-bottom-nav"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#FFFFFF]/95 backdrop-blur-md border-t border-[#D6F0FF] px-2 pb-[env(safe-area-inset-bottom,0px)] shadow-lg shadow-[#17324D]/5"
      >
        <div className="grid grid-cols-4 gap-2 py-1">
          <Link
            to={profile ? '/dashboard' : '/'}
            data-testid="bottom-nav-home"
            className={`min-h-[48px] rounded-xl flex flex-col items-center justify-center px-2 py-1 text-xs font-semibold transition-colors ${
              homeActive
                ? 'bg-[#EAF7FF] text-[#287FC0]'
                : 'text-[#58738A] hover:text-[#17324D]'
            }`}
          >
            <svg
              aria-hidden="true"
              className="w-5 h-5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1v-9.5z" />
            </svg>
            <span className="text-[11px] leading-tight mt-0.5 whitespace-nowrap">
              Home
            </span>
          </Link>

          <Link
            to={profile ? '/mountains' : '/onboarding'}
            data-testid="bottom-nav-mountains"
            className={`min-h-[48px] rounded-xl flex flex-col items-center justify-center px-2 py-1 text-xs font-semibold transition-colors ${
              mountainsActive
                ? 'bg-[#EAF7FF] text-[#287FC0]'
                : 'text-[#58738A] hover:text-[#17324D]'
            }`}
          >
            <svg
              aria-hidden="true"
              className="w-5 h-5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M8 3l4 8 5-5 5 15H2L8 3z" />
            </svg>
            <span className="text-[11px] leading-tight mt-0.5 whitespace-nowrap">
              My Mountains
            </span>
          </Link>

          <Link
            to={profile ? historyPath : '/#how-it-works'}
            data-testid="bottom-nav-journey"
            className={`min-h-[48px] rounded-xl flex flex-col items-center justify-center px-2 py-1 text-xs font-semibold transition-colors ${
              journeyActive
                ? 'bg-[#EAF7FF] text-[#287FC0]'
                : 'text-[#58738A] hover:text-[#17324D]'
            }`}
          >
            <svg
              aria-hidden="true"
              className="w-5 h-5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
              <line x1="16" y1="2" x2="16" y2="6" />
              <line x1="8" y1="2" x2="8" y2="6" />
              <line x1="3" y1="10" x2="21" y2="10" />
            </svg>
            <span className="text-[11px] leading-tight mt-0.5 whitespace-nowrap">
              Journey
            </span>
          </Link>

          <Link
            to={profile ? '/settings' : '/login'}
            data-testid="bottom-nav-profile"
            className={`min-h-[48px] rounded-xl flex flex-col items-center justify-center px-2 py-1 text-xs font-semibold transition-colors ${
              profileActive
                ? 'bg-[#EAF7FF] text-[#287FC0]'
                : 'text-[#58738A] hover:text-[#17324D]'
            }`}
          >
            <svg
              aria-hidden="true"
              className="w-5 h-5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
              <circle cx="12" cy="7" r="4" />
            </svg>
            <span className="text-[11px] leading-tight mt-0.5 whitespace-nowrap">
              Profile
            </span>
          </Link>
        </div>
      </nav>
    </>
  );
};

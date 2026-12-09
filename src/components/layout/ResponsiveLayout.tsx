import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.tsx';
import { SiteFooter } from './SiteFooter.tsx';
import { TopNav } from './TopNav.tsx';
import { SiteSearch } from '../shared/SiteSearch.tsx';

interface ResponsivePageShellProps {
  activeChallengeId?: string | null;
  children: React.ReactNode;
}

interface ExpandableSectionProps {
  title: string;
  subtitle?: string;
  badgeText?: string;
  badge?: string;
  defaultOpenMobile?: boolean;
  defaultExpandedMobile?: boolean;
  testId?: string;
  ariaLabel?: string;
  children: React.ReactNode;
}

/**
 * ExpandableSection:
 * On Mobile (4-column grid, < 680px), secondary dashboard sections can collapse into
 * a thumb-friendly 48px expandable header so the screen stays focused on one primary task at a time.
 * On Tablet (8-column, >= 680px) and Desktop (12-column, >= 1120px), sections are expanded by default.
 */
export const ExpandableSection: React.FC<ExpandableSectionProps> = ({
  title,
  subtitle,
  badgeText,
  badge,
  defaultOpenMobile,
  defaultExpandedMobile,
  testId,
  ariaLabel,
  children,
}) => {
  const resolvedBadge = badgeText ?? badge;
  const resolvedDefaultOpen = defaultOpenMobile ?? defaultExpandedMobile ?? false;
  const [isMobileViewport, setIsMobileViewport] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 680 : false,
  );
  const [mobileExpanded, setMobileExpanded] = useState<boolean>(resolvedDefaultOpen);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mql = window.matchMedia('(max-width: 679.98px)');
    const onChange = (e: MediaQueryListEvent | MediaQueryList) => {
      setIsMobileViewport(e.matches);
    };
    onChange(mql);
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, []);

  const isExpanded = !isMobileViewport || mobileExpanded;

  return (
    <section
      aria-label={ariaLabel || title}
      data-testid={testId}
      className="mtn-card p-4 sm:p-6 space-y-4"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="typo-section-heading">{title}</h2>
            {resolvedBadge && (
              <span className="px-2.5 py-0.5 rounded-lg bg-[#EAF7FF] border border-[#D6F0FF] text-xs font-stats font-semibold text-[#287FC0]">
                {resolvedBadge}
              </span>
            )}
          </div>
          {subtitle && <p className="typo-label">{subtitle}</p>}
        </div>

        {isMobileViewport && (
          <button
            type="button"
            onClick={() => setMobileExpanded((prev) => !prev)}
            aria-expanded={mobileExpanded}
            className="min-h-[48px] px-3.5 py-2 rounded-xl text-xs font-semibold text-[#17324D] bg-[#EAF7FF] hover:bg-[#BCE7FF] border border-[#D6F0FF] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {mobileExpanded ? '▴ Hide' : '▾ Expand'}
          </button>
        )}
      </div>

      <div className={isExpanded ? 'block' : 'hidden'}>{children}</div>
    </section>
  );
};

/**
 * ResponsivePageShell:
 * Content-driven 3-tier navigation & grid shell:
 * - Mobile (< 680px / 4-col grid): Compact top bar + Fixed bottom navigation bar (Home, My Mountains, Journey, Profile)
 * - Tablet (680px–1119px / 8-col grid): Collapsible vertical side-rail navigation + 8-column main canvas
 * - Desktop (>= 1120px / 12-col grid): Full-height fixed-width sidebar navigation (264px) + 12-column main canvas
 */
export const ResponsivePageShell: React.FC<ResponsivePageShellProps> = ({
  activeChallengeId,
  children,
}) => {
  const { profile, isDemoMode } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [railExpanded, setRailExpanded] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  const historyPath = activeChallengeId
    ? `/history/${activeChallengeId}`
    : '/mountains';
  const analyticsPath = activeChallengeId
    ? `/analytics/${activeChallengeId}`
    : '/mountains';

  const homeActive =
    location.pathname === '/' || location.pathname.startsWith('/dashboard');
  const mountainsActive =
    location.pathname.startsWith('/mountains') ||
    location.pathname.startsWith('/onboarding');
  const journeyActive = location.pathname.startsWith('/history');
  const analyticsActive = location.pathname.startsWith('/analytics');
  const profileActive =
    location.pathname.startsWith('/settings') ||
    location.pathname.startsWith('/login') ||
    location.pathname.startsWith('/signup');

  const navItems = [
    {
      key: 'home',
      label: 'Home',
      desktopLabel: 'Dashboard',
      to: profile ? '/dashboard' : '/',
      active: homeActive,
      icon: (
        <svg
          aria-hidden="true"
          className="w-5 h-5 shrink-0"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1v-9.5z" />
        </svg>
      ),
    },
    {
      key: 'mountains',
      label: 'My Mountains',
      desktopLabel: 'My Mountains',
      to: profile ? '/mountains' : '/onboarding',
      active: mountainsActive,
      icon: (
        <svg
          aria-hidden="true"
          className="w-5 h-5 shrink-0"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M8 3l4 8 5-5 5 15H2L8 3z" />
        </svg>
      ),
    },
    {
      key: 'journey',
      label: 'Journey',
      desktopLabel: 'Journey Calendar',
      to: profile ? historyPath : '/#how-it-works',
      active: journeyActive,
      icon: (
        <svg
          aria-hidden="true"
          className="w-5 h-5 shrink-0"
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
      ),
    },
    {
      key: 'analytics',
      label: 'Analytics',
      desktopLabel: 'Progress Analytics',
      to: profile ? analyticsPath : '/#three-states',
      active: analyticsActive,
      icon: (
        <svg
          aria-hidden="true"
          className="w-5 h-5 shrink-0"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M3 3v18h18" />
          <path d="M7 14l4-4 4 3 5-6" />
        </svg>
      ),
    },
    {
      key: 'profile',
      label: 'Profile',
      desktopLabel: 'Profile & Alerts',
      to: profile ? '/settings' : '/login',
      active: profileActive,
      icon: (
        <svg
          aria-hidden="true"
          className="w-5 h-5 shrink-0"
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
      ),
    },
  ];

  return (
    <div className="mtn-shell-layout mtn-shell-layout--authenticated bg-[#F5FBFF] text-[#405D75]">
      {/* Tier 1 (Mobile < 680px): Top bar + Bottom navigation bar via TopNav */}
      <div className="mtn-nav-mobile-only">
        <TopNav activeChallengeId={activeChallengeId} />
      </div>

      {/* Tier 2 (Tablet 680px–1119px): Collapsible Vertical Side-Rail Navigation */}
      <aside
        aria-label="Tablet Side-Rail Navigation"
        data-testid="tablet-side-rail"
        className={`mtn-nav-tablet-rail sticky top-0 h-dvh shrink-0 flex-col justify-between bg-[#FFFFFF] border-r border-[#D6F0FF] py-4 px-2 transition-all z-30 ${
          railExpanded ? 'w-[228px]' : 'w-[92px]'
        }`}
      >
        <div className="space-y-4">
          {/* Brand Logo + Collapse/Expand Toggle */}
          <div className="flex flex-col items-center gap-2 pb-3 border-b border-[#D6F0FF]">
            <Link
              to="/"
              className="min-h-[48px] px-2 rounded-xl flex items-center justify-center font-heading font-extrabold text-[#17324D] hover:text-[#287FC0] text-sm tracking-tight"
            >
              {railExpanded ? 'MOUNTAIN 66' : 'M66'}
            </Link>
            <button
              type="button"
              onClick={() => setRailExpanded((prev) => !prev)}
              aria-expanded={railExpanded}
              aria-label={
                railExpanded
                  ? 'Collapse navigation side rail'
                  : 'Expand navigation side rail'
              }
              data-testid="tablet-rail-collapse-btn"
              className="min-h-[40px] w-full px-2 py-1.5 rounded-xl bg-[#EAF7FF] hover:bg-[#BCE7FF] border border-[#D6F0FF] text-xs font-semibold text-[#17324D] cursor-pointer"
            >
              {railExpanded ? '◂ Collapse' : '▸ Expand'}
            </button>
          </div>

          {/* Primary Navigation Items */}
          <nav
            aria-label="Tablet Primary Navigation"
            className="flex flex-col gap-2"
          >
            {navItems.map((item) => (
              <Link
                key={item.key}
                to={item.to}
                className={`min-h-[48px] rounded-xl px-2.5 py-2 flex items-center transition-colors ${
                  railExpanded
                    ? 'flex-row gap-3 justify-start'
                    : 'flex-col gap-1 justify-center text-center'
                } ${
                  item.active
                    ? 'bg-[#EAF7FF] text-[#287FC0] border border-[#78C6FF] font-semibold shadow-2xs'
                    : 'text-[#58738A] hover:bg-[#F5FBFF] hover:text-[#17324D] border border-transparent'
                }`}
              >
                {item.icon}
                <span className="text-[11px] leading-tight whitespace-nowrap">
                  {railExpanded ? item.desktopLabel : item.label}
                </span>
              </Link>
            ))}
          </nav>
        </div>

        {/* Bottom Actions on Tablet Side-Rail: Search & New Challenge */}
        <div className="space-y-2 pt-3 border-t border-[#D6F0FF]">
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="min-h-[48px] w-full px-2 py-2 rounded-xl bg-[#EAF7FF] hover:bg-[#BCE7FF] border border-[#D6F0FF] text-xs font-semibold text-[#17324D] flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <span>Search</span>
          </button>
          <button
            type="button"
            onClick={() => navigate(profile ? '/onboarding' : '/signup')}
            className="min-h-[48px] w-full px-2 py-2 rounded-xl mtn-btn-primary text-xs flex items-center justify-center cursor-pointer"
          >
            {railExpanded ? '+ New Mountain' : '+ New'}
          </button>
        </div>
      </aside>

      {/* Tier 3 (Web / Desktop >= 1120px): Full-Height Fixed-Width Sidebar Navigation (264px) */}
      <aside
        aria-label="Desktop Full-Height Sidebar Navigation"
        data-testid="desktop-sidebar"
        className="mtn-nav-desktop-sidebar sticky top-0 h-dvh w-[264px] shrink-0 flex-col justify-between bg-[#FFFFFF] border-r border-[#D6F0FF] p-6 z-30"
      >
        <div className="space-y-6">
          {/* Clickable Brand Header */}
          <div className="space-y-2 pb-4 border-b border-[#D6F0FF]">
            <Link
              to="/"
              data-testid="header-home-logo"
              className="inline-block font-heading text-xl font-extrabold tracking-tight text-[#17324D] hover:text-[#287FC0] transition-colors"
            >
              MOUNTAIN 66
            </Link>
            <p className="typo-label">
              66-Unit 3D Habit Companion
            </p>
          </div>

          {/* Primary Action CTA */}
          <button
            type="button"
            onClick={() => navigate(profile ? '/onboarding' : '/signup')}
            className="min-h-[48px] w-full px-4 py-2.5 rounded-xl mtn-btn-primary flex items-center justify-center gap-2 cursor-pointer"
          >
            <span>+ New 66-Unit Mountain</span>
          </button>

          {/* Full Sidebar Navigation Links */}
          <nav
            aria-label="Primary Navigation"
            className="flex flex-col gap-2"
          >
            {navItems.map((item) => (
              <Link
                key={item.key}
                to={item.to}
                className={`min-h-[48px] px-4 py-2.5 rounded-xl flex items-center gap-3 text-sm font-heading transition-colors ${
                  item.active
                    ? 'bg-[#EAF7FF] text-[#17324D] border border-[#78C6FF] font-bold shadow-2xs'
                    : 'text-[#58738A] hover:bg-[#F5FBFF] hover:text-[#17324D] font-semibold border border-transparent'
                }`}
              >
                <span
                  className={
                    item.active ? 'text-[#287FC0]' : 'text-[#58738A]'
                  }
                >
                  {item.icon}
                </span>
                <span>{item.desktopLabel}</span>
              </Link>
            ))}
          </nav>
        </div>

        {/* Bottom Sidebar Search & Climber Account Status */}
        <div className="space-y-4 pt-4 border-t border-[#D6F0FF]">
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            data-testid="open-site-search-btn"
            className="min-h-[48px] w-full px-4 py-2 rounded-xl bg-[#EAF7FF] hover:bg-[#BCE7FF] border border-[#D6F0FF] text-sm font-semibold text-[#17324D] flex items-center justify-between cursor-pointer"
          >
            <span>Search Workspace</span>
            <span className="text-xs text-[#58738A]">⌘K</span>
          </button>

          {profile && (
            <div className="p-3 rounded-2xl bg-[#F5FBFF] border border-[#D6F0FF] space-y-1">
              <div className="text-xs font-heading font-bold text-[#17324D] truncate">
                {profile.displayName || 'Climber'}
              </div>
              <div className="text-[11px] text-[#58738A] truncate">
                {isDemoMode ? 'Demo Sandbox Profile' : profile.email}
              </div>
              {isDemoMode && (
                <Link
                  to="/login"
                  className="inline-block text-[11px] font-semibold text-[#287FC0] hover:text-[#17324D] underline underline-offset-4 pt-1"
                >
                  Switch to Google Account
                </Link>
              )}
            </div>
          )}
        </div>
      </aside>

      {/* Main Content Column (Tablet/Desktop Demo Banner + Constrained Main Canvas + Footer) */}
      <div className="flex-1 min-w-0 flex flex-col justify-between">
        <div>
          {/* Demo Mode Notice on Tablet/Desktop */}
          {profile && isDemoMode && (
            <div
              role="region"
              aria-label="Demo Sandbox Mode Notice"
              className="hidden min-[680px]:flex bg-[#EAF7FF] border-b border-[#D6F0FF] px-6 py-2 flex-wrap items-center justify-between gap-2 text-xs text-[#405D75]"
            >
              <div>
                <strong className="text-[#17324D] font-semibold">
                  Demo Sandbox Mode:
                </strong>{' '}
                Exploring a seeded 66-unit challenge in an isolated PostgreSQL
                sandbox profile.
              </div>
              <Link
                to="/login"
                className="text-[#287FC0] hover:text-[#17324D] font-semibold underline underline-offset-4 whitespace-nowrap shrink-0"
              >
                Switch to Google Account
              </Link>
            </div>
          )}

          <main id="main-content" className="mtn-main-canvas space-y-6">
            {children}
          </main>
        </div>

        <SiteFooter />
      </div>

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
              <h2 className="typo-card-heading">Search MOUNTAIN 66</h2>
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
    </div>
  );
};

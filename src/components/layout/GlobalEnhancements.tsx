import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { captureUtmFromCurrentUrl } from '../../lib/utm.ts';

const COOKIE_CONSENT_KEY = 'mountain66_cookie_consent';

export type CookieConsentChoice = 'accepted' | 'declined' | null;

export const GlobalEnhancements: React.FC = () => {
  const location = useLocation();
  const [scrollProgress, setScrollProgress] = useState(0);
  const [showBackToTop, setShowBackToTop] = useState(false);
  const [cookieConsent, setCookieConsent] = useState<CookieConsentChoice>(() => {
    if (typeof window === 'undefined') return null;
    try {
      const saved = window.localStorage.getItem(COOKIE_CONSENT_KEY);
      if (saved === 'accepted' || saved === 'declined') return saved;
    } catch {
      // Ignore storage read errors
    }
    return null;
  });

  // Task 36: Capture UTM query params into sessionStorage on every route visit
  useEffect(() => {
    captureUtmFromCurrentUrl(location.search);
  }, [location.search]);

  // Task 21 & 22: Update scroll progress bar and Back-to-Top visibility
  useEffect(() => {
    const handleScroll = () => {
      const scrollTop = window.scrollY || document.documentElement.scrollTop;
      const docHeight =
        document.documentElement.scrollHeight -
        document.documentElement.clientHeight;
      const pct =
        docHeight > 0 ? Math.min(100, Math.max(0, (scrollTop / docHeight) * 100)) : 0;
      setScrollProgress(Math.round(pct));
      setShowBackToTop(scrollTop > 280);
    };

    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [location.pathname]);

  // Task 35: Only initialize optional analytics once visitor explicitly accepts cookies
  useEffect(() => {
    if (cookieConsent === 'accepted' && typeof window !== 'undefined') {
      // TODO: Set VITE_ANALYTICS_ID in .env to enable production analytics after consent
      const analyticsId = (
        import.meta.env.VITE_ANALYTICS_ID as string | undefined
      )?.trim();
      if (analyticsId) {
        document.documentElement.setAttribute(
          'data-analytics-consent',
          'granted',
        );
      }
    }
  }, [cookieConsent]);

  const handleCookieChoice = (choice: 'accepted' | 'declined') => {
    setCookieConsent(choice);
    try {
      window.localStorage.setItem(COOKIE_CONSENT_KEY, choice);
    } catch {
      // Ignore storage write errors
    }
  };

  const scrollToTop = () => {
    const prefersReducedMotion =
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({
      top: 0,
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
    });
  };

  return (
    <>
      {/* Task 22: Scroll Progress Bar at the top of the viewport */}
      <div
        role="progressbar"
        aria-label="Page scroll progress"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={scrollProgress}
        data-testid="scroll-progress-bar"
        className="fixed top-0 left-0 right-0 z-50 h-1 bg-transparent pointer-events-none"
      >
        <div
          className="h-full bg-emerald-400 transition-all duration-150"
          style={{ width: `${scrollProgress}%` }}
        />
      </div>

      {/* Floating Back-to-Top button */}
      {showBackToTop && (
        <div className="fixed bottom-5 right-4 z-40">
          <button
            type="button"
            onClick={scrollToTop}
            aria-label="Back to top"
            data-testid="back-to-top-btn"
            className="min-h-[44px] min-w-[44px] px-3 py-2 rounded-full bg-[#0D1520] hover:bg-slate-800 text-slate-100 border border-slate-700 shadow-lg text-xs font-mono font-semibold transition-colors cursor-pointer"
          >
            ↑ Top
          </button>
        </div>
      )}

      {/* Task 35: Cookie Consent Banner (Accept / Decline, gates analytics, links to Privacy Policy) */}
      {cookieConsent === null && (
        <aside
          role="region"
          aria-label="Cookie Consent Banner"
          data-testid="cookie-consent-banner"
          className="fixed bottom-4 left-4 right-4 md:right-auto md:max-w-lg z-50 bg-[#0D1520] border border-slate-700 rounded-xl p-4 shadow-2xl space-y-3"
        >
          <div className="text-xs font-semibold text-white">
            Privacy & Cookie Preferences
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">
            MOUNTAIN 66 uses essential storage for authentication and theme
            preferences. Optional analytics scripts are never loaded unless you
            explicitly accept. Read our{' '}
            <Link
              to="/privacy"
              className="text-emerald-400 hover:text-emerald-300 underline underline-offset-4"
            >
              Privacy & Cookie Policy
            </Link>
            .
          </p>
          <div className="flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => handleCookieChoice('declined')}
              data-testid="cookie-decline-btn"
              className="min-h-[40px] px-3.5 py-1.5 text-xs font-semibold text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors cursor-pointer"
            >
              Decline Optional
            </button>
            <button
              type="button"
              onClick={() => handleCookieChoice('accepted')}
              data-testid="cookie-accept-btn"
              className="min-h-[40px] px-3.5 py-1.5 text-xs font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-lg transition-colors cursor-pointer"
            >
              Accept Cookies
            </button>
          </div>
        </aside>
      )}
    </>
  );
};

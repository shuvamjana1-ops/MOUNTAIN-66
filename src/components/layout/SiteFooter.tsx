import React from 'react';
import { Link } from 'react-router-dom';

export const SiteFooter: React.FC = () => {
  const currentYear = new Date().getFullYear();

  return (
    <footer
      role="contentinfo"
      data-testid="site-footer"
      className="border-t border-slate-800/80 px-6 py-10 text-xs text-slate-400 bg-[#090E16]"
    >
      <div className="max-w-7xl mx-auto space-y-8">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
          {/* Column 1: Brand & Clickable Homepage Logo */}
          <div className="md:col-span-5 space-y-2.5">
            <Link
              to="/"
              data-testid="footer-home-logo"
              className="inline-block text-base font-bold tracking-tight text-white hover:text-emerald-400 transition-colors"
            >
              MOUNTAIN 66
            </Link>
            <p className="text-xs text-slate-300 leading-relaxed max-w-sm">
              Visual 66-unit procedural 3D mountain habit companion. Self-tracking
              motivational tool—not medical, psychological, or therapeutic care.
            </p>
          </div>

          {/* Column 2: Core Product Links (Deduplicated & Verified) */}
          <nav
            aria-label="Footer Product Navigation"
            className="md:col-span-4 space-y-2"
          >
            <div className="text-xs font-semibold text-white uppercase tracking-wider">
              Mountain Workspace
            </div>
            <ul className="grid grid-cols-2 gap-2 pt-1">
              <li>
                <Link
                  to="/"
                  className="hover:text-emerald-400 transition-colors inline-block py-1"
                >
                  Home Overview
                </Link>
              </li>
              <li>
                <Link
                  to="/dashboard"
                  className="hover:text-emerald-400 transition-colors inline-block py-1"
                >
                  Dashboard
                </Link>
              </li>
              <li>
                <Link
                  to="/mountains"
                  className="hover:text-emerald-400 transition-colors inline-block py-1"
                >
                  All Mountains
                </Link>
              </li>
              <li>
                <Link
                  to="/onboarding"
                  className="hover:text-emerald-400 transition-colors inline-block py-1"
                >
                  New Challenge
                </Link>
              </li>
              <li>
                <Link
                  to="/settings"
                  className="hover:text-emerald-400 transition-colors inline-block py-1"
                >
                  Settings & Alerts
                </Link>
              </li>
              <li>
                <a
                  href="/#faq"
                  className="hover:text-emerald-400 transition-colors inline-block py-1"
                >
                  66-Unit FAQ
                </a>
              </li>
            </ul>
          </nav>

          {/* Column 3: Account & Legal Compliance */}
          <nav
            aria-label="Footer Account and Legal Navigation"
            className="md:col-span-3 space-y-2"
          >
            <div className="text-xs font-semibold text-white uppercase tracking-wider">
              Account & Privacy
            </div>
            <ul className="space-y-1.5 pt-1">
              <li>
                <Link
                  to="/login"
                  className="hover:text-emerald-400 transition-colors inline-block py-1"
                >
                  Sign In
                </Link>
              </li>
              <li>
                <Link
                  to="/signup"
                  className="hover:text-emerald-400 transition-colors inline-block py-1"
                >
                  Create Account
                </Link>
              </li>
              <li>
                <Link
                  to="/privacy"
                  className="hover:text-emerald-400 transition-colors inline-block py-1"
                >
                  Privacy & Cookie Policy
                </Link>
              </li>
            </ul>
          </nav>
        </div>

        {/* Bottom Copyright & Last Updated Bar */}
        <div className="pt-6 border-t border-slate-800/80 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-slate-400">
          <div data-testid="footer-copyright">
            © {currentYear} MOUNTAIN 66. All rights reserved.
          </div>
          <div className="font-mono text-slate-400" data-testid="footer-last-updated">
            Last updated: <time dateTime="2026-12-09">December 9, 2026</time>
          </div>
        </div>
      </div>
    </footer>
  );
};

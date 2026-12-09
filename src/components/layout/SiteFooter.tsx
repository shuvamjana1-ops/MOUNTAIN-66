import React from 'react';
import { Link } from 'react-router-dom';

export const SiteFooter: React.FC = () => {
  const currentYear = new Date().getFullYear();

  return (
    <footer
      role="contentinfo"
      data-testid="site-footer"
      className="border-t border-[#D6F0FF] px-4 sm:px-6 pt-6 pb-24 md:py-10 text-xs text-[#58738A] bg-[#EAF7FF]"
    >
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
          {/* Column 1: Brand & Clickable Homepage Logo */}
          <div className="md:col-span-5 space-y-2">
            <Link
              to="/"
              data-testid="footer-home-logo"
              className="inline-block font-heading text-base font-extrabold tracking-tight text-[#17324D] hover:text-[#287FC0] transition-colors"
            >
              MOUNTAIN 66
            </Link>
            <p className="text-xs text-[#405D75] leading-relaxed max-w-sm">
              A peaceful journey through a beautiful blue world. Visual 66-unit
              procedural 3D mountain habit companion—self-tracking motivational
              tool, not medical or therapeutic care.
            </p>
          </div>

          {/* Column 2: Core Product Links */}
          <nav
            aria-label="Footer Product Navigation"
            className="md:col-span-4 space-y-2"
          >
            <div className="text-xs font-semibold font-heading text-[#17324D]">
              Mountain Workspace
            </div>
            <ul className="grid grid-cols-2 gap-2">
              <li>
                <Link
                  to="/"
                  className="text-[#287FC0] hover:text-[#17324D] transition-colors inline-flex items-center min-h-[40px] py-1 font-medium"
                >
                  Home Overview
                </Link>
              </li>
              <li>
                <Link
                  to="/dashboard"
                  className="text-[#287FC0] hover:text-[#17324D] transition-colors inline-flex items-center min-h-[40px] py-1 font-medium"
                >
                  Dashboard
                </Link>
              </li>
              <li>
                <Link
                  to="/mountains"
                  className="text-[#287FC0] hover:text-[#17324D] transition-colors inline-flex items-center min-h-[40px] py-1 font-medium"
                >
                  My Mountains
                </Link>
              </li>
              <li>
                <Link
                  to="/onboarding"
                  className="text-[#287FC0] hover:text-[#17324D] transition-colors inline-flex items-center min-h-[40px] py-1 font-medium"
                >
                  New Challenge
                </Link>
              </li>
              <li>
                <Link
                  to="/settings"
                  className="text-[#287FC0] hover:text-[#17324D] transition-colors inline-flex items-center min-h-[40px] py-1 font-medium"
                >
                  Profile & Alerts
                </Link>
              </li>
              <li>
                <a
                  href="/#faq"
                  className="text-[#287FC0] hover:text-[#17324D] transition-colors inline-flex items-center min-h-[40px] py-1 font-medium"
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
            <div className="text-xs font-semibold font-heading text-[#17324D]">
              Account & Privacy
            </div>
            <ul className="space-y-2">
              <li>
                <Link
                  to="/login"
                  className="text-[#287FC0] hover:text-[#17324D] transition-colors inline-flex items-center min-h-[40px] py-1 font-medium"
                >
                  Sign In
                </Link>
              </li>
              <li>
                <Link
                  to="/signup"
                  className="text-[#287FC0] hover:text-[#17324D] transition-colors inline-flex items-center min-h-[40px] py-1 font-medium"
                >
                  Create Account
                </Link>
              </li>
              <li>
                <Link
                  to="/privacy"
                  className="text-[#287FC0] hover:text-[#17324D] transition-colors inline-flex items-center min-h-[40px] py-1 font-medium"
                >
                  Privacy & Cookie Policy
                </Link>
              </li>
            </ul>
          </nav>
        </div>

        {/* Bottom Copyright & Last Updated Bar */}
        <div className="pt-4 border-t border-[#D6F0FF] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-[#58738A]">
          <div data-testid="footer-copyright">
            © {currentYear} MOUNTAIN 66. All rights reserved.
          </div>
          <div className="font-stats text-[#58738A]" data-testid="footer-last-updated">
            Last updated: <time dateTime="2026-12-09">December 9, 2026</time>
          </div>
        </div>
      </div>
    </footer>
  );
};

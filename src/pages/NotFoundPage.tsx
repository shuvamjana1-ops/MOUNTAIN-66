import React from 'react';
import { Link } from 'react-router-dom';
import { TopNav } from '../components/layout/TopNav.tsx';
import { SiteFooter } from '../components/layout/SiteFooter.tsx';
import { SiteSearch } from '../components/shared/SiteSearch.tsx';

export const NotFoundPage: React.FC = () => {
  return (
    <div className="min-h-screen bg-[#F5FBFF] text-[#17324D] flex flex-col">
      <TopNav />

      <main
        id="main-content"
        className="flex-1 max-w-3xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-12 space-y-6"
      >
        <div className="mtn-card p-4 sm:p-6 space-y-4">
          <div className="typo-label text-[#287FC0]">
            Error 404 · Off the Marked Alpine Trail
          </div>
          <h1 className="typo-page-heading">
            404 — This Mountain Trail Does Not Exist
          </h1>
          <p className="typo-body text-[#405D75]">
            The page or ridge you were looking for could not be found. Use the
            search box below to locate a feature or return to Base Camp.
          </p>

          <div className="flex flex-wrap items-center gap-2 pt-2">
            <Link
              to="/"
              data-testid="not-found-home-link"
              className="mtn-btn-primary min-h-[48px] inline-flex items-center px-6 rounded-xl transition-all"
            >
              Return to Homepage
            </Link>
            <Link
              to="/dashboard"
              className="mtn-btn-surface min-h-[48px] inline-flex items-center px-4 rounded-xl transition-all"
            >
              Open Active Dashboard
            </Link>
            <Link
              to="/onboarding"
              className="mtn-btn-surface min-h-[48px] inline-flex items-center px-4 rounded-xl transition-all"
            >
              Create 66-Unit Challenge
            </Link>
          </div>
        </div>

        <section
          aria-label="Search MOUNTAIN 66"
          className="mtn-card p-4 sm:p-6 space-y-4"
        >
          <h2 className="typo-section-heading">
            Search Pages, Habit Rules & FAQs
          </h2>
          <SiteSearch />
        </section>
      </main>

      <SiteFooter />
    </div>
  );
};

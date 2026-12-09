import React from 'react';
import { Link } from 'react-router-dom';
import { TopNav } from '../components/layout/TopNav.tsx';
import { SiteFooter } from '../components/layout/SiteFooter.tsx';
import { SiteSearch } from '../components/shared/SiteSearch.tsx';

export const NotFoundPage: React.FC = () => {
  return (
    <div className="min-h-screen bg-[#090E16] text-slate-100 flex flex-col">
      <TopNav />

      <main
        id="main-content"
        className="flex-1 max-w-3xl w-full mx-auto px-6 py-12 space-y-8"
      >
        <div className="bg-[#0D1520] border border-slate-800 rounded-xl p-6 sm:p-8 space-y-4">
          <div className="text-xs font-mono text-amber-400">
            Error 404 · Off the Marked Alpine Trail
          </div>
          <h1 className="text-3xl font-bold text-white">
            404 — This Mountain Trail Does Not Exist
          </h1>
          <p className="text-sm text-slate-300 leading-relaxed">
            The page or ridge you were looking for could not be found. Use the
            search box below to locate a feature or return to Base Camp.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Link
              to="/"
              data-testid="not-found-home-link"
              className="min-h-[44px] inline-flex items-center px-5 py-2.5 text-sm font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-lg transition-colors"
            >
              Return to Homepage
            </Link>
            <Link
              to="/dashboard"
              className="min-h-[44px] inline-flex items-center px-4 py-2.5 text-sm font-semibold text-slate-100 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg transition-colors"
            >
              Open Active Dashboard
            </Link>
            <Link
              to="/onboarding"
              className="min-h-[44px] inline-flex items-center px-4 py-2.5 text-sm font-semibold text-slate-100 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg transition-colors"
            >
              Create 66-Unit Challenge
            </Link>
          </div>
        </div>

        <section
          aria-label="Search MOUNTAIN 66"
          className="bg-[#0D1520] border border-slate-800 rounded-xl p-6 space-y-3"
        >
          <h2 className="text-lg font-bold text-white">
            Search Pages, Habit Rules & FAQs
          </h2>
          <SiteSearch />
        </section>
      </main>

      <SiteFooter />
    </div>
  );
};

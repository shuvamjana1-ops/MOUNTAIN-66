import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { TopNav } from '../components/layout/TopNav.tsx';
import { SiteFooter } from '../components/layout/SiteFooter.tsx';

const COOKIE_CONSENT_KEY = 'mountain66_cookie_consent';

export const PrivacyPage: React.FC = () => {
  const [consentStatus, setConsentStatus] = useState<string>(() => {
    if (typeof window === 'undefined') return 'Not selected';
    return window.localStorage.getItem(COOKIE_CONSENT_KEY) || 'Not selected';
  });

  const updateConsent = (choice: 'accepted' | 'declined') => {
    try {
      window.localStorage.setItem(COOKIE_CONSENT_KEY, choice);
      setConsentStatus(choice);
    } catch {
      // Ignore storage errors
    }
  };

  return (
    <div className="min-h-screen bg-[#090E16] text-slate-100 flex flex-col">
      <TopNav />

      <main
        id="main-content"
        className="flex-1 max-w-4xl w-full mx-auto px-6 py-10 space-y-8"
      >
        <div>
          <div className="text-xs font-mono text-emerald-400">
            Compliance, Data Isolation & Cookie Controls
          </div>
          <h1 className="text-3xl font-bold text-white mt-1.5">
            Privacy & Cookie Policy
          </h1>
          <p className="text-xs text-slate-400 font-mono mt-1">
            Last updated: <time dateTime="2026-12-09">December 9, 2026</time>
          </p>
        </div>

        <section className="bg-[#0D1520] border border-slate-800 rounded-xl p-6 space-y-4 text-sm text-slate-300 leading-relaxed">
          <h2 className="text-lg font-bold text-white">
            1. Private-by-Default Habit & Journal Storage
          </h2>
          <p>
            Every habit challenge, daily check-in, and reflection journal note
            you create in MOUNTAIN 66 is scoped strictly to your authenticated
            user ID (`user_id`) in PostgreSQL. Your personal habit names are
            never included in browser lock-screen push notifications or shared
            in public feeds.
          </p>

          <h2 className="text-lg font-bold text-white pt-2">
            2. Cookie & Local Storage Preferences
          </h2>
          <p>
            We use essential browser storage solely to remember your cookie
            consent preference (`mountain66_cookie_consent`) and authenticated
            session state. Optional analytics or campaign scripts remain
            disabled unless you explicitly click “Accept Cookies”.
          </p>

          <div className="p-4 rounded-xl bg-[#090E16] border border-slate-800 flex flex-wrap items-center justify-between gap-4">
            <div className="text-xs">
              Current cookie preference:{' '}
              <strong className="text-emerald-400 font-mono uppercase">
                {consentStatus}
              </strong>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => updateConsent('declined')}
                className="min-h-[40px] px-3 py-1.5 text-xs font-semibold text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-lg cursor-pointer"
              >
                Decline Optional Cookies
              </button>
              <button
                type="button"
                onClick={() => updateConsent('accepted')}
                className="min-h-[40px] px-3 py-1.5 text-xs font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-lg cursor-pointer"
              >
                Accept Cookies
              </button>
            </div>
          </div>

          <h2 className="text-lg font-bold text-white pt-2">
            3. Permanent Account & Data Deletion
          </h2>
          <p>
            You may permanently erase all of your profiles, habits, 66-unit
            challenges, check-ins, and journal notes at any time from the{' '}
            <Link
              to="/settings"
              className="text-emerald-400 hover:text-emerald-300 underline underline-offset-4"
            >
              Climber Settings
            </Link>{' '}
            page.
          </p>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
};

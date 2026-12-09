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
    <div className="min-h-screen bg-[#F5FBFF] text-[#17324D] flex flex-col">
      <TopNav />

      <main
        id="main-content"
        className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-6"
      >
        <div className="space-y-2">
          <div className="typo-label text-[#287FC0]">
            Compliance, Data Isolation & Cookie Controls
          </div>
          <h1 className="typo-page-heading">
            Privacy & Cookie Policy
          </h1>
          <p className="typo-label text-[#58738A]">
            Last updated: <time dateTime="2026-12-09">December 9, 2026</time>
          </p>
        </div>

        <section className="mtn-card p-4 sm:p-6 space-y-4">
          <h2 className="typo-section-heading">
            1. Private-by-Default Habit & Journal Storage
          </h2>
          <p className="typo-body text-[#405D75]">
            Every habit challenge, daily check-in, and reflection journal note
            you create in MOUNTAIN 66 is scoped strictly to your authenticated
            user ID (`user_id`) in PostgreSQL. Your personal habit names are
            never included in browser lock-screen push notifications or shared
            in public feeds.
          </p>

          <h2 className="typo-section-heading pt-2">
            2. Cookie & Local Storage Preferences
          </h2>
          <p className="typo-body text-[#405D75]">
            We use essential browser storage solely to remember your cookie
            consent preference (`mountain66_cookie_consent`) and authenticated
            session state. Optional analytics or campaign scripts remain
            disabled unless you explicitly click “Accept Cookies”.
          </p>

          <div className="p-4 rounded-2xl bg-[#EAF7FF] border border-[#D6F0FF] flex flex-wrap items-center justify-between gap-4">
            <div className="typo-body text-[#17324D]">
              Current cookie preference:{' '}
              <strong className="text-[#167A70] font-bold">
                {consentStatus}
              </strong>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => updateConsent('declined')}
                className="mtn-btn-surface min-h-[48px] px-4 rounded-xl cursor-pointer"
              >
                Decline Optional Cookies
              </button>
              <button
                type="button"
                onClick={() => updateConsent('accepted')}
                className="mtn-btn-primary min-h-[48px] px-4 rounded-xl cursor-pointer"
              >
                Accept Cookies
              </button>
            </div>
          </div>

          <h2 className="typo-section-heading pt-2">
            3. Permanent Account & Data Deletion
          </h2>
          <p className="typo-body text-[#405D75]">
            You may permanently erase all of your profiles, habits, 66-unit
            challenges, check-ins, and journal notes at any time from the{' '}
            <Link
              to="/settings"
              className="text-[#287FC0] hover:text-[#17324D] font-semibold underline underline-offset-4"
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

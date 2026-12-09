import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';

export interface SearchableItem {
  id: string;
  title: string;
  category: string;
  summary: string;
  path: string;
  keywords: string;
}

export const SITE_SEARCH_INDEX: ReadonlyArray<SearchableItem> = [
  {
    id: 'home',
    title: 'MOUNTAIN 66 Overview & 3D Terrain Preview',
    category: 'Page',
    summary:
      'Explore the 66-unit procedural 3D mountain mechanic, three day states, and interactive terrain elevation preview.',
    path: '/',
    keywords: 'home landing mountain 66 3d terrain preview mechanic habit',
  },
  {
    id: 'dashboard',
    title: 'Active Mountain Dashboard & Daily Check-In',
    category: 'Workspace',
    summary:
      'Log today’s check-in (-1 unit for Goal Met, +1 unit for Setback), write a reflection journal note, and manage reminders.',
    path: '/dashboard',
    keywords: 'dashboard checkin goal met setback relapse journal units remaining',
  },
  {
    id: 'onboarding',
    title: 'Create a New 66-Unit Habit Challenge',
    category: 'Onboarding',
    summary:
      'Define your habit name, observable daily success criteria, IANA timezone midnight boundary, and reminder time.',
    path: '/onboarding',
    keywords: 'new challenge onboarding create habit criteria timezone',
  },
  {
    id: 'mountains',
    title: 'All Mountain Challenges Library',
    category: 'Workspace',
    summary:
      'View and switch between all active and completed 66-unit mountain habit journeys.',
    path: '/mountains',
    keywords: 'mountains library challenges active completed list',
  },
  {
    id: 'settings',
    title: 'Climber Profile, Push Notifications & Data Privacy',
    category: 'Settings',
    summary:
      'Configure browser push notification reminders, IANA timezone, display name, or permanently delete account data.',
    path: '/settings',
    keywords: 'settings profile push notifications reminder timezone delete account',
  },
  {
    id: 'faq',
    title: 'Frequently Asked Questions (66-Unit Framework)',
    category: 'Guide',
    summary:
      'Answers on how setbacks preserve past successes, why missed days have zero penalty, and how audited corrections work.',
    path: '/#faq',
    keywords: 'faq questions help missed day relapse streak correction',
  },
  {
    id: 'privacy',
    title: 'Privacy Policy, Cookie Preferences & Self-Tracking Notice',
    category: 'Compliance',
    summary:
      'Details on private-by-default data isolation, cookie consent controls, and account data deletion.',
    path: '/privacy',
    keywords: 'privacy policy cookies consent gdpr data deletion security',
  },
  {
    id: 'login',
    title: 'Sign In or Launch Seeded Demo Sandbox',
    category: 'Account',
    summary:
      'Sign in with Google or email/password, or explore an isolated 66-unit PostgreSQL Demo Sandbox.',
    path: '/login',
    keywords: 'login sign in google password demo sandbox account',
  },
];

interface SiteSearchProps {
  onSelectResult?: () => void;
  autoFocus?: boolean;
  compact?: boolean;
}

export const SiteSearch: React.FC<SiteSearchProps> = ({
  onSelectResult,
  autoFocus = false,
  compact = false,
}) => {
  const [query, setQuery] = useState('');
  const navigate = useNavigate();

  const results = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) {
      return SITE_SEARCH_INDEX;
    }
    return SITE_SEARCH_INDEX.filter(
      (item) =>
        item.title.toLowerCase().includes(trimmed) ||
        item.summary.toLowerCase().includes(trimmed) ||
        item.category.toLowerCase().includes(trimmed) ||
        item.keywords.toLowerCase().includes(trimmed),
    );
  }, [query]);

  const handleNavigate = (path: string) => {
    onSelectResult?.();
    if (path.startsWith('/#')) {
      navigate('/');
      window.setTimeout(() => {
        const el = document.getElementById(path.slice(2));
        el?.scrollIntoView({ behavior: 'smooth' });
      }, 80);
    } else {
      navigate(path);
    }
  };

  return (
    <div className="space-y-4" data-testid="site-search-container">
      <div>
        <label htmlFor="site-search-input" className="sr-only">
          Search MOUNTAIN 66 pages, features, and FAQs
        </label>
        <div className="relative">
          <input
            id="site-search-input"
            type="search"
            autoFocus={autoFocus}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search pages, 66-unit rules, journaling, reminders, or FAQ..."
            data-testid="site-search-input"
            className="w-full min-h-[48px] px-4 py-2 bg-[#F5FBFF] border border-[#D6F0FF] rounded-xl text-[15px] text-[#17324D] placeholder-[#58738A] focus:outline-none focus:border-[#287FC0]"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search query"
              className="absolute right-2 top-1/2 -translate-y-1/2 min-h-[40px] px-3 py-1 text-xs font-semibold text-[#287FC0] hover:text-[#17324D] cursor-pointer"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      {results.length === 0 ? (
        <div
          role="status"
          data-testid="site-search-no-results"
          className="p-4 rounded-2xl bg-[#EAF7FF] border border-[#D6F0FF] text-xs text-[#405D75]"
        >
          No results found for <strong className="text-[#17324D]">“{query}”</strong>. Try searching for{' '}
          <span className="text-[#287FC0] font-semibold">check-in</span>,{' '}
          <span className="text-[#287FC0] font-semibold">journal</span>,{' '}
          <span className="text-[#287FC0] font-semibold">relapse</span>, or{' '}
          <span className="text-[#287FC0] font-semibold">reminders</span>.
        </div>
      ) : (
        <ul
          role="listbox"
          aria-label="Site search results"
          data-testid="site-search-results"
          className={`divide-y divide-[#D6F0FF] border border-[#D6F0FF] rounded-2xl bg-[#FFFFFF] overflow-y-auto ${
            compact ? 'max-h-60' : 'max-h-80'
          }`}
        >
          {results.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => handleNavigate(item.path)}
                className="w-full min-h-[56px] text-left p-4 hover:bg-[#EAF7FF] transition-colors flex flex-col gap-2 cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-heading font-semibold text-[#17324D]">
                    {item.title}
                  </span>
                  <span className="typo-label text-[#287FC0] shrink-0">
                    {item.category}
                  </span>
                </div>
                <p className="text-xs text-[#405D75] leading-relaxed">
                  {item.summary}
                </p>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

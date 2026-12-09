import React, { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

interface SeoEntry {
  title: string; // Under 60 chars, format: "Page Name | MOUNTAIN 66"
  description: string; // 120 to 160 chars
}

const ROUTE_SEO_MAP: Record<string, SeoEntry> = {
  '/': {
    title: '3D Habit Improvement Journey | MOUNTAIN 66',
    description:
      'Carve down a 66-unit procedural 3D mountain with daily habit check-ins, reflection journaling, and supportive reminders on MOUNTAIN 66.',
  },
  '/login': {
    title: 'Sign In to Your Mountain | MOUNTAIN 66',
    description:
      'Sign in to your private MOUNTAIN 66 account to check in on your active 66-unit 3D mountain challenge, review journal notes, and track milestones.',
  },
  '/signup': {
    title: 'Create Your 66-Unit Account | MOUNTAIN 66',
    description:
      'Create a private MOUNTAIN 66 account to generate your deterministic 66-unit 3D mountain and build lasting daily habits without streak anxiety.',
  },
  '/onboarding': {
    title: 'New 66-Unit Habit Challenge | MOUNTAIN 66',
    description:
      'Define your daily habit goal, clear success criteria, IANA timezone boundary, and supportive reminder schedule to launch a 66-unit mountain.',
  },
  '/dashboard': {
    title: 'Active Mountain Dashboard | MOUNTAIN 66',
    description:
      'Inspect your live 3D procedural mountain terrain, submit today’s check-in and reflection journal note, and manage daily reminder notifications.',
  },
  '/mountains': {
    title: 'Your Mountain Challenges | MOUNTAIN 66',
    description:
      'Browse all of your active and completed 66-unit mountain habit challenges, compare remaining units, and switch between personal journeys.',
  },
  '/settings': {
    title: 'Climber Profile & Reminders | MOUNTAIN 66',
    description:
      'Update your climber display name, default IANA timezone, supportive browser push notification schedule, and account data privacy controls.',
  },
  '/privacy': {
    title: 'Privacy & Cookie Policy | MOUNTAIN 66',
    description:
      'Learn how MOUNTAIN 66 protects your private habit check-ins, reflection journal entries, cookie preferences, and account deletion rights.',
  },
};

function resolveSeoForPath(pathname: string): SeoEntry {
  if (ROUTE_SEO_MAP[pathname]) {
    return ROUTE_SEO_MAP[pathname];
  }
  if (pathname.startsWith('/history/')) {
    return {
      title: 'Check-In Calendar & Journal | MOUNTAIN 66',
      description:
        'Explore your monthly habit check-in calendar, review and edit daily reflection journal notes, and inspect your audited check-in history.',
    };
  }
  if (pathname.startsWith('/analytics/')) {
    return {
      title: 'Habit Progress Analytics | MOUNTAIN 66',
      description:
        'Analyze your 66-unit mountain elevation curve, cumulative successful days, setback resilience, and weekly check-in consistency charts.',
    };
  }
  return {
    title: '404 Trail Not Found | MOUNTAIN 66',
    description:
      'The mountain trail or page you requested could not be found. Search MOUNTAIN 66 or return to base camp to continue your 66-unit habit journey.',
  };
}

function setMetaTag(selector: string, attribute: string, value: string) {
  const el = document.querySelector(selector);
  if (el) {
    el.setAttribute(attribute, value);
  }
}

export const OFFICIAL_SITE_URL = 'https://mountain-66.shuvamjana1.workers.dev';

export const PageSeo: React.FC = () => {
  const location = useLocation();

  useEffect(() => {
    const seo = resolveSeoForPath(location.pathname);
    document.title = seo.title;

    setMetaTag('meta[name="description"]', 'content', seo.description);
    setMetaTag('meta[property="og:title"]', 'content', seo.title);
    setMetaTag('meta[property="og:description"]', 'content', seo.description);
    setMetaTag('meta[name="twitter:title"]', 'content', seo.title);
    setMetaTag('meta[name="twitter:description"]', 'content', seo.description);

    const canonicalUrl = `${OFFICIAL_SITE_URL}${location.pathname}`;
    setMetaTag('link[rel="canonical"]', 'href', canonicalUrl);
    setMetaTag('meta[property="og:url"]', 'content', canonicalUrl);
  }, [location.pathname]);

  return null;
};

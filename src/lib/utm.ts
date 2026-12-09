import React, { useEffect, useState } from 'react';

export interface UtmParams {
  utm_source: string;
  utm_medium: string;
  utm_campaign: string;
  utm_term: string;
  utm_content: string;
}

const UTM_STORAGE_KEY = 'mountain66_session_utm';
const UTM_KEYS: ReadonlyArray<keyof UtmParams> = [
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_term',
  'utm_content',
];

const EMPTY_UTM: UtmParams = {
  utm_source: '',
  utm_medium: '',
  utm_campaign: '',
  utm_term: '',
  utm_content: '',
};

export function captureUtmFromCurrentUrl(search?: string): UtmParams {
  if (typeof window === 'undefined' && !search) {
    return { ...EMPTY_UTM };
  }

  let stored: UtmParams = { ...EMPTY_UTM };
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      const raw = window.sessionStorage.getItem(UTM_STORAGE_KEY);
      if (raw) {
        stored = { ...EMPTY_UTM, ...(JSON.parse(raw) as Partial<UtmParams>) };
      }
    }
  } catch {
    // Ignore storage read errors
  }

  const queryString =
    search !== undefined
      ? search
      : typeof window !== 'undefined'
        ? window.location.search
        : '';
  const params = new URLSearchParams(queryString);
  let updated = false;

  for (const key of UTM_KEYS) {
    const val = params.get(key)?.trim();
    if (val) {
      stored[key] = val.slice(0, 120);
      updated = true;
    }
  }

  if (updated && typeof window !== 'undefined' && window.sessionStorage) {
    try {
      window.sessionStorage.setItem(UTM_STORAGE_KEY, JSON.stringify(stored));
    } catch {
      // Ignore storage write errors
    }
  }

  return stored;
}

export const UtmHiddenFields: React.FC = () => {
  const [utm, setUtm] = useState<UtmParams>(() => captureUtmFromCurrentUrl());

  useEffect(() => {
    setUtm(captureUtmFromCurrentUrl());
  }, []);

  return React.createElement(
    React.Fragment,
    null,
    React.createElement('input', { type: 'hidden', name: 'utm_source', value: utm.utm_source }),
    React.createElement('input', { type: 'hidden', name: 'utm_medium', value: utm.utm_medium }),
    React.createElement('input', { type: 'hidden', name: 'utm_campaign', value: utm.utm_campaign }),
    React.createElement('input', { type: 'hidden', name: 'utm_term', value: utm.utm_term }),
    React.createElement('input', { type: 'hidden', name: 'utm_content', value: utm.utm_content })
  );
};

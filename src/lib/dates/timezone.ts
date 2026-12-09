/**
 * Timezone and local calendar date utilities.
 * Ensures timestamps are stored in UTC while local calendar dates (YYYY-MM-DD)
 * are deterministically evaluated in the challenge's IANA timezone.
 */

export const COMMON_TIMEZONES: string[] = [
  'Asia/Kolkata',
  'UTC',
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Los_Angeles',
  'America/Sao_Paulo',
  'Europe/London',
  'Europe/Berlin',
  'Europe/Paris',
  'Asia/Dubai',
  'Asia/Singapore',
  'Asia/Tokyo',
  'Australia/Sydney',
  'Pacific/Auckland',
];

export function isValidIanaTimezone(tz: string): boolean {
  if (!tz || typeof tz !== 'string') return false;
  try {
    Intl.DateTimeFormat(undefined, { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

export function getBrowserTimezone(fallback = 'Asia/Kolkata'): string {
  try {
    const resolved = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return isValidIanaTimezone(resolved) ? resolved : fallback;
  } catch {
    return fallback;
  }
}

/**
 * Formats a Date (or UTC timestamp) into YYYY-MM-DD in the given IANA timezone.
 */
export function getLocalDateString(date: Date = new Date(), timezone = 'UTC'): string {
  const safeTz = isValidIanaTimezone(timezone) ? timezone : 'UTC';
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: safeTz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const parts = formatter.formatToParts(date);
  const year = parts.find((p) => p.type === 'year')?.value ?? '1970';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${year}-${month}-${day}`;
}

export function isValidLocalDateFormat(dateStr: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

/**
 * Compares two YYYY-MM-DD strings lexicographically.
 * Returns -1 if a < b, 0 if a === b, 1 if a > b.
 */
export function compareLocalDates(a: string, b: string): number {
  if (a === b) return 0;
  return a < b ? -1 : 1;
}

/**
 * Returns true if targetLocalDate is strictly after today's local date in the given timezone.
 */
export function isFutureLocalDate(
  targetLocalDate: string,
  timezone: string,
  now: Date = new Date(),
): boolean {
  const todayLocal = getLocalDateString(now, timezone);
  return compareLocalDates(targetLocalDate, todayLocal) > 0;
}

/**
 * Adds `days` to a YYYY-MM-DD string and returns the new YYYY-MM-DD string.
 */
export function addDaysToLocalDate(localDate: string, days: number): string {
  const [y, m, d] = localDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  const year = dt.getUTCFullYear();
  const month = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const day = String(dt.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Computes the inclusive calendar day count (1-indexed) between startDate and currentDate.
 * If startDate === currentDate, challengeDay is 1.
 */
export function calculateChallengeDayNumber(
  startDate: string,
  currentLocalDate: string,
): number {
  const [sy, sm, sd] = startDate.split('-').map(Number);
  const [cy, cm, cd] = currentLocalDate.split('-').map(Number);
  const startUtc = Date.UTC(sy, sm - 1, sd);
  const currentUtc = Date.UTC(cy, cm - 1, cd);
  const diffDays = Math.floor((currentUtc - startUtc) / (1000 * 60 * 60 * 24));
  return Math.max(1, diffDays + 1);
}

/**
 * Generates an inclusive list of YYYY-MM-DD dates from startDate to endDate.
 */
export function listLocalDatesBetween(startDate: string, endDate: string): string[] {
  if (compareLocalDates(startDate, endDate) > 0) return [];
  const result: string[] = [];
  let cursor = startDate;
  let guard = 0;
  while (compareLocalDates(cursor, endDate) <= 0 && guard < 1500) {
    result.push(cursor);
    cursor = addDaysToLocalDate(cursor, 1);
    guard++;
  }
  return result;
}

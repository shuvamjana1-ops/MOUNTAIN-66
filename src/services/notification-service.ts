/**
 * Supportive Browser Push Notification Service (`notification-service.ts`)
 *
 * Schedules and dispatches opt-in daily check-in reminders at the user's chosen
 * local time (HH:MM) in their configured IANA timezone.
 *
 * Security & Privacy Rules:
 * - Never expose private habit names or sensitive challenge details on shared lock screens.
 * - Always use supportive, calm, non-shaming wording.
 */

import { getLocalDateString, isValidIanaTimezone } from '../lib/dates/timezone.ts';

export interface SupportiveNotificationPayload {
  title: string;
  body: string;
  tag: string;
  timestampIso: string;
  localTimeFormatted: string;
}

export const SUPPORTIVE_REMINDER_TEMPLATES: ReadonlyArray<{
  title: string;
  body: string;
}> = [
  {
    title: 'MOUNTAIN 66 · Daily Check-in Ready',
    body: 'Your daily check-in is ready. Take a calm moment to reflect on today—every honest step forward counts.',
  },
  {
    title: 'MOUNTAIN 66 · Evening Reflection',
    body: 'A gentle reminder to log today’s step on your mountain and jot down a short journal reflection.',
  },
  {
    title: 'MOUNTAIN 66 · One Day, One Step',
    body: 'Whenever you are ready, check in on your journey. Progress is built through honesty and patience, not perfection.',
  },
];

export type BrowserNotificationPermission =
  | 'granted'
  | 'denied'
  | 'default'
  | 'unsupported';

export function getBrowserNotificationPermission(): BrowserNotificationPermission {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export async function requestBrowserNotificationPermission(): Promise<BrowserNotificationPermission> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  try {
    const result = await Notification.requestPermission();
    return result;
  } catch {
    return Notification.permission;
  }
}

/**
 * Formats the current local time as "HH:MM" (24-hour) in the given IANA timezone.
 */
export function getCurrentLocalTimeHHMM(
  date: Date = new Date(),
  timezone = 'UTC',
): string {
  const safeTz = isValidIanaTimezone(timezone) ? timezone : 'UTC';
  const formatter = new Intl.DateTimeFormat('en-GB', {
    timeZone: safeTz,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const parts = formatter.formatToParts(date);
  const hour = parts.find((p) => p.type === 'hour')?.value ?? '00';
  const minute = parts.find((p) => p.type === 'minute')?.value ?? '00';
  return `${hour.padStart(2, '0')}:${minute.padStart(2, '0')}`;
}

/**
 * Determines whether the daily reminder should trigger at this moment.
 * Returns true if:
 * 1. Reminders are enabled (`reminderEnabled === true`)
 * 2. Today's check-in has not been submitted yet (`hasCheckedInToday === false`)
 * 3. Current local time in `timezone` has reached or passed `reminderTime` (within a 60-minute window or exact match)
 * 4. We have not already dispatched a reminder for `todayLocalDate`
 */
export function shouldTriggerDailyReminder(params: {
  reminderEnabled: boolean;
  reminderTime: string; // HH:MM
  timezone: string;
  hasCheckedInToday: boolean;
  lastRemindedLocalDate: string | null;
  now?: Date;
}): boolean {
  const {
    reminderEnabled,
    reminderTime,
    timezone,
    hasCheckedInToday,
    lastRemindedLocalDate,
    now = new Date(),
  } = params;

  if (!reminderEnabled || hasCheckedInToday) {
    return false;
  }

  const todayLocal = getLocalDateString(now, timezone);
  if (lastRemindedLocalDate === todayLocal) {
    return false;
  }

  const currentHHMM = getCurrentLocalTimeHHMM(now, timezone);
  const [targetH, targetM] = reminderTime.split(':').map(Number);
  const [currH, currM] = currentHHMM.split(':').map(Number);

  if (
    Number.isNaN(targetH) ||
    Number.isNaN(targetM) ||
    Number.isNaN(currH) ||
    Number.isNaN(currM)
  ) {
    return false;
  }

  const targetMinutes = targetH * 60 + targetM;
  const currentMinutes = currH * 60 + currM;

  // Trigger if current local time is at or up to 90 minutes past the configured reminder time
  return (
    currentMinutes >= targetMinutes && currentMinutes <= targetMinutes + 90
  );
}

/**
 * Builds a privacy-safe, supportive notification payload without exposing private habit names.
 */
export function buildSupportiveNotificationPayload(
  timezone: string,
  templateIndex = 0,
  now: Date = new Date(),
): SupportiveNotificationPayload {
  const template =
    SUPPORTIVE_REMINDER_TEMPLATES[
      Math.abs(templateIndex) % SUPPORTIVE_REMINDER_TEMPLATES.length
    ];
  const todayLocal = getLocalDateString(now, timezone);
  const localTimeFormatted = getCurrentLocalTimeHHMM(now, timezone);

  return {
    title: template.title,
    body: template.body,
    tag: `mountain66-checkin-${todayLocal}`,
    timestampIso: now.toISOString(),
    localTimeFormatted,
  };
}

/**
 * Dispatches a browser push notification via the Web Notifications API if granted,
 * and returns the payload so the UI can also display an in-app supportive reminder banner.
 */
export function dispatchSupportiveBrowserNotification(
  timezone: string,
  templateIndex = 0,
): {
  payload: SupportiveNotificationPayload;
  dispatchedToBrowserPush: boolean;
} {
  const payload = buildSupportiveNotificationPayload(timezone, templateIndex);
  const permission = getBrowserNotificationPermission();
  let dispatchedToBrowserPush = false;

  if (permission === 'granted' && typeof window !== 'undefined') {
    try {
      const notification = new Notification(payload.title, {
        body: payload.body,
        tag: payload.tag,
        silent: false,
      });
      notification.onclick = () => {
        window.focus();
        notification.close();
      };
      dispatchedToBrowserPush = true;
    } catch {
      dispatchedToBrowserPush = false;
    }
  }

  return {
    payload,
    dispatchedToBrowserPush,
  };
}

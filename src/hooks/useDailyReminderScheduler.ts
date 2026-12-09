import { useEffect, useState } from 'react';
import { getLocalDateString } from '../lib/dates/timezone.ts';
import {
  dispatchSupportiveBrowserNotification,
  shouldTriggerDailyReminder,
  SupportiveNotificationPayload,
} from '../services/notification-service.ts';

const LAST_REMINDED_STORAGE_KEY = 'mountain66_last_reminded_local_date';

export function useDailyReminderScheduler(params: {
  reminderEnabled: boolean;
  reminderTime: string;
  timezone: string;
  hasCheckedInToday: boolean;
}) {
  const { reminderEnabled, reminderTime, timezone, hasCheckedInToday } = params;
  const [activeReminderBanner, setActiveReminderBanner] =
    useState<SupportiveNotificationPayload | null>(null);

  useEffect(() => {
    if (!reminderEnabled || hasCheckedInToday) {
      setActiveReminderBanner(null);
      return;
    }

    const checkSchedule = () => {
      const lastReminded =
        typeof window !== 'undefined'
          ? window.localStorage.getItem(LAST_REMINDED_STORAGE_KEY)
          : null;

      const shouldFire = shouldTriggerDailyReminder({
        reminderEnabled,
        reminderTime,
        timezone,
        hasCheckedInToday,
        lastRemindedLocalDate: lastReminded,
      });

      if (shouldFire) {
        const todayLocal = getLocalDateString(new Date(), timezone);
        if (typeof window !== 'undefined') {
          window.localStorage.setItem(LAST_REMINDED_STORAGE_KEY, todayLocal);
        }
        const { payload } = dispatchSupportiveBrowserNotification(timezone, 0);
        setActiveReminderBanner(payload);
      }
    };

    checkSchedule();
    const timer = window.setInterval(checkSchedule, 30000);
    return () => window.clearInterval(timer);
  }, [reminderEnabled, reminderTime, timezone, hasCheckedInToday]);

  return {
    activeReminderBanner,
    dismissReminderBanner: () => setActiveReminderBanner(null),
  };
}

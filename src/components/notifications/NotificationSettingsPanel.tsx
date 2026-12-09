import React, { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext.tsx';
import { COMMON_TIMEZONES } from '../../lib/dates/timezone.ts';
import {
  BrowserNotificationPermission,
  dispatchSupportiveBrowserNotification,
  getBrowserNotificationPermission,
  getCurrentLocalTimeHHMM,
  requestBrowserNotificationPermission,
  SUPPORTIVE_REMINDER_TEMPLATES,
  SupportiveNotificationPayload,
} from '../../services/notification-service.ts';

interface NotificationSettingsPanelProps {
  compact?: boolean;
}

export const NotificationSettingsPanel: React.FC<
  NotificationSettingsPanelProps
> = ({ compact = false }) => {
  const { profile, apiFetch, refreshProfile } = useAuth();

  const [reminderEnabled, setReminderEnabled] = useState<boolean>(
    profile?.reminderEnabled ?? false,
  );
  const [reminderTime, setReminderTime] = useState<string>(
    profile?.reminderTime ?? '20:00',
  );
  const [timezone, setTimezone] = useState<string>(
    profile?.timezone ?? 'Asia/Kolkata',
  );
  const [permission, setPermission] = useState<BrowserNotificationPermission>(
    () => getBrowserNotificationPermission(),
  );
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [testPreview, setTestPreview] =
    useState<SupportiveNotificationPayload | null>(null);
  const [templateIndex, setTemplateIndex] = useState(0);

  useEffect(() => {
    if (profile) {
      setReminderEnabled(profile.reminderEnabled);
      setReminderTime(profile.reminderTime);
      setTimezone(profile.timezone);
    }
  }, [profile]);

  const handleRequestPermission = async () => {
    const result = await requestBrowserNotificationPermission();
    setPermission(result);
    if (result === 'granted') {
      setStatusMessage(
        'Browser push notifications enabled. Reminders will appear at your scheduled local time.',
      );
    } else if (result === 'denied') {
      setStatusMessage(
        'Browser push permission is blocked in browser settings; supportive in-app reminders remain active.',
      );
    }
  };

  const handleSaveReminderSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    setSaving(true);
    setStatusMessage(null);
    try {
      await apiFetch('/api/profile', {
        method: 'PATCH',
        body: JSON.stringify({
          displayName: profile.displayName || 'Climber',
          timezone,
          reminderEnabled,
          reminderTime,
        }),
      });
      setStatusMessage(
        reminderEnabled
          ? `Daily check-in reminder scheduled for ${reminderTime} (${timezone}).`
          : 'Daily check-in reminders turned off.',
      );
      await refreshProfile();
    } catch (err: unknown) {
      setStatusMessage(
        err instanceof Error
          ? err.message
          : 'Failed to save reminder settings.',
      );
    } finally {
      setSaving(false);
    }
  };

  const handleSendTestNotification = () => {
    const nextIdx = (templateIndex + 1) % SUPPORTIVE_REMINDER_TEMPLATES.length;
    setTemplateIndex(nextIdx);
    const { payload, dispatchedToBrowserPush } =
      dispatchSupportiveBrowserNotification(timezone, nextIdx);
    setTestPreview(payload);
    setStatusMessage(
      dispatchedToBrowserPush
        ? 'Supportive push notification sent to your browser and previewed below.'
        : 'Supportive reminder previewed below (grant browser push permission to receive OS-level alerts).',
    );
  };

  const currentLocalClock = getCurrentLocalTimeHHMM(new Date(), timezone);
  const timezoneOptions = Array.from(
    new Set([timezone, ...COMMON_TIMEZONES]),
  );

  return (
    <section
      aria-label="Daily Check-in Notification Settings"
      data-testid="notification-settings-panel"
      className="mtn-card p-4 sm:p-6 space-y-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2">
          <div className="typo-label text-[#287FC0]">
            Supportive Check-in Reminders · Browser Push & In-App Service
          </div>
          <h2 className="typo-section-heading">
            Daily Reminder & Push Notification Settings
          </h2>
          <p className="typo-body text-[#405D75] max-w-2xl">
            Reminders trigger at your chosen local time using encouraging,
            non-shaming wording. Private habit names are never exposed in
            lock-screen push notifications.
          </p>
        </div>

        <div className="typo-label text-[#58738A] bg-[#EAF7FF] border border-[#D6F0FF] rounded-xl px-4 py-2 tabular-nums">
          Local Time ({timezone}):{' '}
          <strong className="text-[#17324D] font-bold">{currentLocalClock}</strong>
        </div>
      </div>

      {/* Browser Push Permission Status Bar */}
      <div className="p-4 rounded-2xl bg-[#EAF7FF] border border-[#D6F0FF] flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="text-sm font-semibold text-[#17324D]">
            Browser Push Notification Channel:{' '}
            <span
              data-testid="push-permission-status"
              className={`font-semibold ${
                permission === 'granted'
                  ? 'text-[#167A70]'
                  : permission === 'denied'
                    ? 'text-[#7A4B00]'
                    : 'text-[#287FC0]'
              }`}
            >
              {permission === 'granted'
                ? 'GRANTED (Active)'
                : permission === 'denied'
                  ? 'BLOCKED (In-App Fallback Active)'
                  : permission === 'unsupported'
                    ? 'IN-APP REMINDER MODE'
                    : 'OPT-IN AVAILABLE'}
            </span>
          </div>
          <p className="typo-label text-[#58738A]">
            Sample message:{' '}
            <span className="text-[#17324D] italic">
              “{SUPPORTIVE_REMINDER_TEMPLATES[templateIndex].body}”
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {permission === 'default' && (
            <button
              type="button"
              onClick={handleRequestPermission}
              className="mtn-btn-primary min-h-[48px] px-4 rounded-xl transition-all whitespace-nowrap shrink-0 cursor-pointer"
            >
              Enable Browser Push Permission
            </button>
          )}
          <button
            type="button"
            onClick={handleSendTestNotification}
            data-testid="send-test-notification-button"
            className="mtn-btn-surface min-h-[48px] px-4 rounded-xl transition-all whitespace-nowrap shrink-0 cursor-pointer"
          >
            Send Test Reminder Now
          </button>
        </div>
      </div>

      {/* Live Notification Dispatch Preview Card */}
      {testPreview && (
        <div
          role="region"
          aria-label="Dispatched Notification Preview"
          data-testid="notification-preview-card"
          className="p-4 rounded-2xl bg-[#EAF7FF] border border-[#78C6FF] flex items-start justify-between gap-4"
        >
          <div className="space-y-2">
            <div className="flex items-center gap-2 typo-label text-[#167A70] font-semibold">
              <span>{testPreview.title}</span>
              <span aria-hidden="true">·</span>
              <span>{testPreview.localTimeFormatted} Local</span>
            </div>
            <p className="typo-body text-[#17324D]">
              {testPreview.body}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setTestPreview(null)}
            className="min-h-[48px] px-4 typo-label text-[#287FC0] hover:bg-[#BCE7FF] rounded-xl cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Form to configure schedule */}
      <form
        onSubmit={handleSaveReminderSettings}
        className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end pt-4 border-t border-[#D6F0FF]"
      >
        <div className="md:col-span-4 space-y-2">
          <label className="min-h-[48px] inline-flex items-center gap-2 text-sm font-semibold text-[#17324D] cursor-pointer">
            <input
              type="checkbox"
              checked={reminderEnabled}
              onChange={(e) => setReminderEnabled(e.target.checked)}
              data-testid="reminder-enabled-checkbox"
              className="w-5 h-5 rounded border-[#9DD7FF] bg-[#FFFFFF] text-[#287FC0]"
            />
            <span>Enable Daily Check-in Reminder</span>
          </label>
          <p className="typo-label text-[#58738A]">
            Opt-in only. Quietly skipped if you already checked in today.
          </p>
        </div>

        <div className="md:col-span-3 space-y-2">
          <label
            htmlFor="panel-reminder-time"
            className="block typo-label text-[#17324D]"
          >
            Local Reminder Time
          </label>
          <input
            id="panel-reminder-time"
            type="time"
            value={reminderTime}
            onChange={(e) => setReminderTime(e.target.value)}
            data-testid="reminder-time-input"
            className="w-full min-h-[48px] px-4 py-2 bg-[#FFFFFF] border border-[#D6F0FF] rounded-xl text-sm text-[#17324D] font-semibold"
          />
        </div>

        {!compact && (
          <div className="md:col-span-3 space-y-2">
            <label
              htmlFor="panel-reminder-tz"
              className="block typo-label text-[#17324D]"
            >
              IANA Timezone
            </label>
            <select
              id="panel-reminder-tz"
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              className="w-full min-h-[48px] px-4 py-2 bg-[#FFFFFF] border border-[#D6F0FF] rounded-xl text-sm text-[#17324D]"
            >
              {timezoneOptions.map((tz) => (
                <option key={tz} value={tz}>
                  {tz}
                </option>
              ))}
            </select>
          </div>
        )}

        <div
          className={
            compact
              ? 'md:col-span-5 flex justify-end'
              : 'md:col-span-2 flex justify-end'
          }
        >
          <button
            type="submit"
            disabled={saving}
            data-testid="save-reminder-settings-button"
            className="mtn-btn-primary w-full md:w-auto min-h-[48px] px-4 rounded-xl transition-all whitespace-nowrap shrink-0 cursor-pointer"
          >
            {saving ? 'Saving...' : 'Save Reminder Schedule'}
          </button>
        </div>
      </form>

      {statusMessage && (
        <div
          role="status"
          data-testid="reminder-status-message"
          className="typo-label text-[#167A70] bg-[#E3F6F1] border border-[#9FE0CE] rounded-xl p-4"
        >
          {statusMessage}
        </div>
      )}
    </section>
  );
};

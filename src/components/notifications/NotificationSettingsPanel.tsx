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
      className="bg-[#0D1520] border border-slate-800 rounded-xl p-6 space-y-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="text-xs font-mono text-emerald-400">
            Supportive Check-in Reminders · Browser Push & In-App Service
          </div>
          <h2 className="text-lg font-bold text-white mt-1">
            Daily Reminder & Push Notification Settings
          </h2>
          <p className="text-xs text-slate-300 mt-1 max-w-2xl leading-relaxed">
            Reminders trigger at your chosen local time using encouraging,
            non-shaming wording. Private habit names are never exposed in
            lock-screen push notifications.
          </p>
        </div>

        <div className="text-xs font-mono text-slate-400 bg-[#090E16] border border-slate-800 rounded-lg px-3 py-2 tabular-nums">
          Local Time ({timezone}):{' '}
          <strong className="text-slate-100">{currentLocalClock}</strong>
        </div>
      </div>

      {/* Browser Push Permission Status Bar */}
      <div className="p-4 rounded-xl bg-[#090E16] border border-slate-800/90 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-0.5">
          <div className="text-xs font-semibold text-slate-200">
            Browser Push Notification Channel:{' '}
            <span
              data-testid="push-permission-status"
              className={`font-mono ${
                permission === 'granted'
                  ? 'text-emerald-400'
                  : permission === 'denied'
                    ? 'text-amber-400'
                    : 'text-slate-300'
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
          <p className="text-xs text-slate-400">
            Sample message:{' '}
            <span className="text-slate-300 italic">
              “{SUPPORTIVE_REMINDER_TEMPLATES[templateIndex].body}”
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {permission === 'default' && (
            <button
              type="button"
              onClick={handleRequestPermission}
              className="px-3.5 py-2 text-xs font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Enable Browser Push Permission
            </button>
          )}
          <button
            type="button"
            onClick={handleSendTestNotification}
            data-testid="send-test-notification-button"
            className="px-3.5 py-2 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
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
          className="p-4 rounded-xl bg-emerald-950/40 border border-emerald-700/80 flex items-start justify-between gap-4"
        >
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-mono text-emerald-300">
              <span>{testPreview.title}</span>
              <span aria-hidden="true">·</span>
              <span>{testPreview.localTimeFormatted} Local</span>
            </div>
            <p className="text-xs sm:text-sm text-slate-100 leading-relaxed">
              {testPreview.body}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setTestPreview(null)}
            className="text-xs text-slate-400 hover:text-white px-2 py-1 rounded cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Form to configure schedule */}
      <form
        onSubmit={handleSaveReminderSettings}
        className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end pt-2 border-t border-slate-800/80"
      >
        <div className="md:col-span-4">
          <label className="inline-flex items-center gap-2.5 text-sm font-medium text-slate-100 cursor-pointer">
            <input
              type="checkbox"
              checked={reminderEnabled}
              onChange={(e) => setReminderEnabled(e.target.checked)}
              data-testid="reminder-enabled-checkbox"
              className="rounded border-slate-700 bg-[#090E16] text-emerald-500"
            />
            <span>Enable Daily Check-in Reminder</span>
          </label>
          <p className="text-xs text-slate-400 mt-1">
            Opt-in only. Quietly skipped if you already checked in today.
          </p>
        </div>

        <div className="md:col-span-3">
          <label
            htmlFor="panel-reminder-time"
            className="block text-xs font-medium text-slate-300"
          >
            Local Reminder Time
          </label>
          <input
            id="panel-reminder-time"
            type="time"
            value={reminderTime}
            onChange={(e) => setReminderTime(e.target.value)}
            data-testid="reminder-time-input"
            className="mt-1.5 w-full px-3 py-2 bg-[#090E16] border border-slate-700 rounded-lg text-xs text-white font-mono"
          />
        </div>

        {!compact && (
          <div className="md:col-span-3">
            <label
              htmlFor="panel-reminder-tz"
              className="block text-xs font-medium text-slate-300"
            >
              IANA Timezone
            </label>
            <select
              id="panel-reminder-tz"
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              className="mt-1.5 w-full px-3 py-2 bg-[#090E16] border border-slate-700 rounded-lg text-xs text-white"
            >
              {timezoneOptions.map((tz) => (
                <option key={tz} value={tz}>
                  {tz}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className={compact ? 'md:col-span-5 flex justify-end' : 'md:col-span-2 flex justify-end'}>
          <button
            type="submit"
            disabled={saving}
            data-testid="save-reminder-settings-button"
            className="w-full md:w-auto px-4 py-2 text-xs font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {saving ? 'Saving...' : 'Save Reminder Schedule'}
          </button>
        </div>
      </form>

      {statusMessage && (
        <div
          role="status"
          data-testid="reminder-status-message"
          className="text-xs text-emerald-300 bg-emerald-950/30 border border-emerald-800/60 rounded-lg px-3.5 py-2.5"
        >
          {statusMessage}
        </div>
      )}
    </section>
  );
};

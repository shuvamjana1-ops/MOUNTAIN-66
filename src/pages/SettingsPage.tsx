import React, { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigate } from 'react-router-dom';
import { TopNav } from '../components/layout/TopNav.tsx';
import { NotificationSettingsPanel } from '../components/notifications/NotificationSettingsPanel.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { COMMON_TIMEZONES } from '../lib/dates/timezone.ts';
import {
  UpdateProfileInput,
  updateProfileSchema,
} from '../lib/validation/schemas.ts';

export const SettingsPage: React.FC = () => {
  const { profile, apiFetch, refreshProfile, signOut, isDemoMode } = useAuth();
  const navigate = useNavigate();

  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<UpdateProfileInput>({
    resolver: zodResolver(updateProfileSchema),
    defaultValues: {
      displayName: profile?.displayName || 'Climber',
      timezone: profile?.timezone || 'Asia/Kolkata',
      reminderEnabled: profile?.reminderEnabled || false,
      reminderTime: profile?.reminderTime || '20:00',
    },
  });

  useEffect(() => {
    if (profile) {
      reset({
        displayName: profile.displayName,
        timezone: profile.timezone,
        reminderEnabled: profile.reminderEnabled,
        reminderTime: profile.reminderTime,
      });
    }
  }, [profile, reset]);

  const onSubmit = async (values: UpdateProfileInput) => {
    setSaveMessage(null);
    setSaveError(null);
    try {
      await apiFetch('/api/profile', {
        method: 'PATCH',
        body: JSON.stringify(values),
      });
      await refreshProfile();
      setSaveMessage('Profile preferences saved to PostgreSQL.');
    } catch (err: unknown) {
      setSaveError(
        err instanceof Error ? err.message : 'Failed to update settings.',
      );
    }
  };

  const handleDeleteAccountData = async () => {
    setDeleting(true);
    try {
      await apiFetch('/api/profile', {
        method: 'DELETE',
      });
      await signOut();
      navigate('/');
    } catch (err: unknown) {
      setSaveError(
        err instanceof Error ? err.message : 'Failed to delete account data.',
      );
      setDeleting(false);
    }
  };

  const handleSignOut = async () => {
    await signOut();
    navigate('/');
  };

  const timezoneList = Array.from(
    new Set([profile?.timezone || 'Asia/Kolkata', ...COMMON_TIMEZONES]),
  );

  return (
    <div className="min-h-screen bg-[#090E16] text-slate-100 flex flex-col">
      <TopNav />

      <main className="flex-1 max-w-4xl w-full mx-auto px-6 py-10 space-y-8">
        <div>
          <div className="text-xs font-mono text-emerald-400">
            Account Preferences, Push Notifications & Data Privacy
          </div>
          <h1 className="text-3xl font-bold text-white mt-1">
            Climber Profile & Notification Settings
          </h1>
          <p className="text-sm text-slate-300 mt-1">
            Configure your timezone boundary, supportive browser push
            notifications, and account data controls.
          </p>
        </div>

        {/* Dedicated Browser Push & Notification Settings Panel */}
        <NotificationSettingsPanel />

        {/* Profile Identity & Timezone Form */}
        <form
          onSubmit={handleSubmit(onSubmit)}
          noValidate
          className="bg-[#0D1520] border border-slate-800 rounded-xl p-6 sm:p-8 space-y-6"
        >
          <h2 className="text-lg font-bold text-white">
            Climber Identity & Default Timezone
          </h2>

          {saveMessage && (
            <div
              role="status"
              className="p-3.5 rounded-lg bg-emerald-950/60 border border-emerald-700 text-xs text-emerald-200"
            >
              {saveMessage}
            </div>
          )}
          {saveError && (
            <div
              role="alert"
              className="p-3.5 rounded-lg bg-red-950/60 border border-red-800 text-xs text-red-200"
            >
              {saveError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div>
              <label
                htmlFor="settings-display-name"
                className="block text-sm font-semibold text-slate-100"
              >
                Display Name
              </label>
              <input
                id="settings-display-name"
                type="text"
                {...register('displayName')}
                className="mt-2 w-full px-3.5 py-2.5 bg-[#090E16] border border-slate-700 rounded-lg text-sm text-white"
              />
              {errors.displayName && (
                <p role="alert" className="text-xs text-red-400 mt-1">
                  {errors.displayName.message}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="settings-timezone"
                className="block text-sm font-semibold text-slate-100"
              >
                Default IANA Timezone
              </label>
              <select
                id="settings-timezone"
                {...register('timezone')}
                className="mt-2 w-full px-3.5 py-2.5 bg-[#090E16] border border-slate-700 rounded-lg text-sm text-white"
              >
                {timezoneList.map((tz) => (
                  <option key={tz} value={tz}>
                    {tz}
                  </option>
                ))}
              </select>
              {errors.timezone && (
                <p role="alert" className="text-xs text-red-400 mt-1">
                  {errors.timezone.message}
                </p>
              )}
            </div>
          </div>

          <div className="pt-4 border-t border-slate-800/80 flex items-center justify-end">
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2.5 text-xs font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-lg transition-colors cursor-pointer"
            >
              {isSubmitting ? 'Saving...' : 'Save Identity Settings'}
            </button>
          </div>
        </form>

        {/* Privacy, Safety Disclaimer & Account Data Deletion */}
        <section className="bg-[#0D1520] border border-slate-800 rounded-xl p-6 sm:p-8 space-y-4">
          <h2 className="text-lg font-bold text-white">
            Privacy, Data Ownership & Self-Tracking Notice
          </h2>
          <p className="text-xs text-slate-300 leading-relaxed">
            <strong>Private by default:</strong> Your habits, challenges, daily
            journal reflections, and check-ins are strictly scoped to your
            account ID (`user_id`) and never appear in public URLs, social
            feeds, or leaderboards.
          </p>
          <p className="text-xs text-slate-300 leading-relaxed">
            <strong>Self-tracking disclaimer:</strong> MOUNTAIN 66 is a personal
            motivational self-tracking tool. The 66-unit framework is not
            medical, psychological, diagnostic, or addiction-treatment care, and
            does not guarantee behavior change in a fixed timeline.
          </p>

          <div className="pt-4 border-t border-slate-800 flex flex-wrap items-center justify-between gap-4">
            <button
              type="button"
              onClick={handleSignOut}
              className="px-4 py-2 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors cursor-pointer"
            >
              {isDemoMode ? 'Exit Demo Sandbox' : 'Sign Out'}
            </button>

            {!confirmDeleteOpen ? (
              <button
                type="button"
                onClick={() => setConfirmDeleteOpen(true)}
                className="px-4 py-2 text-xs font-medium text-red-300 bg-red-950/50 hover:bg-red-900/60 border border-red-800/80 rounded-lg transition-colors cursor-pointer"
              >
                Delete All Account & Habit Data
              </button>
            ) : (
              <div className="flex flex-wrap items-center gap-2 bg-red-950/40 border border-red-800 p-3 rounded-lg">
                <span className="text-xs text-red-200">
                  Permanently erase all habits, challenges, journal notes,
                  check-ins, and profile records?
                </span>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={handleDeleteAccountData}
                  className="px-3 py-1.5 text-xs font-semibold text-white bg-red-600 hover:bg-red-500 rounded cursor-pointer"
                >
                  {deleting ? 'Erasing...' : 'Confirm Permanent Deletion'}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDeleteOpen(false)}
                  className="px-3 py-1.5 text-xs text-slate-300 bg-slate-800 rounded cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </section>
      </main>
    </div>
  );
};

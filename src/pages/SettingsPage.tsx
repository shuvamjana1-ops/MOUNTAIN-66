import React, { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigate } from 'react-router-dom';
import { TopNav } from '../components/layout/TopNav.tsx';
import { SiteFooter } from '../components/layout/SiteFooter.tsx';
import { NotificationSettingsPanel } from '../components/notifications/NotificationSettingsPanel.tsx';
import { ConfirmModal } from '../components/shared/ConfirmModal.tsx';
import { CopyButton } from '../components/shared/CopyButton.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { COMMON_TIMEZONES } from '../lib/dates/timezone.ts';
import { UtmHiddenFields } from '../lib/utm.ts';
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
  const [confirmSignOutOpen, setConfirmSignOutOpen] = useState(false);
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
      setSaveMessage(
        'Profile preferences saved to PostgreSQL. Next step: return to your dashboard to continue your climb.',
      );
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
      setConfirmDeleteOpen(false);
      await signOut();
      navigate('/');
    } catch (err: unknown) {
      setSaveError(
        err instanceof Error ? err.message : 'Failed to delete account data.',
      );
      setDeleting(false);
      setConfirmDeleteOpen(false);
    }
  };

  const handleConfirmSignOut = async () => {
    setConfirmSignOutOpen(false);
    await signOut();
    navigate('/');
  };

  const timezoneList = Array.from(
    new Set([profile?.timezone || 'Asia/Kolkata', ...COMMON_TIMEZONES]),
  );

  return (
    <div className="min-h-screen bg-[#090E16] text-slate-100 flex flex-col">
      <TopNav />

      <main
        id="main-content"
        className="flex-1 max-w-4xl w-full mx-auto px-6 py-10 space-y-8"
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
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

          {profile?.id && (
            <div className="bg-[#0D1520] border border-slate-800 rounded-xl p-3 flex items-center gap-3">
              <div className="text-xs">
                <span className="text-slate-400">Climber ID:</span>{' '}
                <code className="font-mono text-emerald-300">
                  {profile.id.slice(0, 18)}
                </code>
              </div>
              <CopyButton
                value={profile.id}
                label="Copy ID"
                copiedLabel="ID Copied!"
                ariaLabel="Copy your climber account identifier"
              />
            </div>
          )}
        </div>

        {/* Dedicated Browser Push & Notification Settings Panel */}
        <NotificationSettingsPanel />

        {/* Profile Identity & Timezone Form */}
        <form
          onSubmit={handleSubmit(onSubmit)}
          noValidate
          className="bg-[#0D1520] border border-slate-800 rounded-xl p-6 sm:p-8 space-y-6"
        >
          <UtmHiddenFields />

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
                aria-invalid={Boolean(errors.displayName)}
                aria-describedby={
                  errors.displayName ? 'settings-display-name-error' : undefined
                }
                {...register('displayName')}
                className="mt-2 w-full min-h-[44px] px-3.5 py-2.5 bg-[#090E16] border border-slate-700 rounded-lg text-sm text-white"
              />
              {errors.displayName && (
                <p
                  id="settings-display-name-error"
                  role="alert"
                  className="text-xs text-red-400 mt-1"
                >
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
                aria-invalid={Boolean(errors.timezone)}
                aria-describedby={
                  errors.timezone ? 'settings-timezone-error' : undefined
                }
                {...register('timezone')}
                className="mt-2 w-full min-h-[44px] px-3.5 py-2.5 bg-[#090E16] border border-slate-700 rounded-lg text-sm text-white"
              >
                {timezoneList.map((tz) => (
                  <option key={tz} value={tz}>
                    {tz}
                  </option>
                ))}
              </select>
              {errors.timezone && (
                <p
                  id="settings-timezone-error"
                  role="alert"
                  className="text-xs text-red-400 mt-1"
                >
                  {errors.timezone.message}
                </p>
              )}
            </div>
          </div>

          <div className="pt-4 border-t border-slate-800/80 flex items-center justify-end">
            <button
              type="submit"
              disabled={isSubmitting}
              className="min-h-[44px] px-5 py-2.5 text-xs font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-lg transition-colors inline-flex items-center gap-2 cursor-pointer"
            >
              {isSubmitting && (
                <span
                  aria-hidden="true"
                  className="w-3.5 h-3.5 rounded-full border-2 border-slate-950 border-t-transparent animate-spin"
                />
              )}
              <span>
                {isSubmitting ? 'Saving...' : 'Save Identity Settings'}
              </span>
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
              onClick={() => setConfirmSignOutOpen(true)}
              data-testid="open-signout-modal-btn"
              className="min-h-[44px] px-4 py-2 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors cursor-pointer"
            >
              {isDemoMode ? 'Exit Demo Sandbox' : 'Sign Out'}
            </button>

            <button
              type="button"
              onClick={() => setConfirmDeleteOpen(true)}
              data-testid="open-delete-account-modal-btn"
              className="min-h-[44px] px-4 py-2 text-xs font-medium text-red-300 bg-red-950/50 hover:bg-red-900/60 border border-red-800/80 rounded-lg transition-colors cursor-pointer"
            >
              Delete All Account & Habit Data
            </button>
          </div>
        </section>
      </main>

      {/* Task 32: Accessible Confirmation Modals for Destructive & Important Actions */}
      <ConfirmModal
        isOpen={confirmSignOutOpen}
        title={isDemoMode ? 'Exit Demo Sandbox?' : 'Sign Out of MOUNTAIN 66?'}
        description="You can sign back in at any time to resume your 66-unit mountain journey."
        confirmLabel={isDemoMode ? 'Confirm Exit' : 'Confirm Sign Out'}
        onConfirm={handleConfirmSignOut}
        onCancel={() => setConfirmSignOutOpen(false)}
      />

      <ConfirmModal
        isOpen={confirmDeleteOpen}
        title="Permanently Delete All Account & Habit Data?"
        description="This action permanently erases all of your habits, 66-unit mountain challenges, daily check-ins, reflection journal notes, and profile records from PostgreSQL. This cannot be undone."
        confirmLabel="Confirm Permanent Deletion"
        variant="danger"
        isLoading={deleting}
        onConfirm={handleDeleteAccountData}
        onCancel={() => setConfirmDeleteOpen(false)}
      />

      <SiteFooter />
    </div>
  );
};

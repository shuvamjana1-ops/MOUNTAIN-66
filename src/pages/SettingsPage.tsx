import React, { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigate } from 'react-router-dom';
import { ResponsivePageShell } from '../components/layout/ResponsiveLayout.tsx';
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
    <ResponsivePageShell>
      <div className="mtn-grid items-start" data-testid="settings-responsive-grid">
        <header className="mtn-col-full flex flex-wrap items-start justify-between gap-4 pb-6 border-b border-[#D6F0FF]">
          <div className="space-y-2">
            <div className="typo-label text-[#287FC0]">
              Account Preferences, Push Notifications & Data Privacy
            </div>
            <h1 className="typo-page-heading">
              Climber Profile & Notification Settings
            </h1>
            <p className="typo-body mtn-prose text-[#405D75]">
              Configure your timezone boundary, supportive browser push
              notifications, and account data controls.
            </p>
          </div>

          {profile?.id && (
            <div className="mtn-card p-4 flex items-center gap-4">
              <div className="typo-label">
                <span className="text-[#58738A]">Climber ID:</span>{' '}
                <code className="font-mono text-[#287FC0] font-semibold">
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
        </header>

        {/* Left Column on Tablet/Desktop: Dedicated Browser Push & Notification Settings Panel */}
        <div className="mtn-col-half">
          <NotificationSettingsPanel />
        </div>

        {/* Right Column on Tablet/Desktop: Profile Identity & Timezone Form */}
        <form
          onSubmit={handleSubmit(onSubmit)}
          noValidate
          className="mtn-col-half mtn-card p-4 min-[1120px]:p-6 space-y-6"
        >
          <UtmHiddenFields />

          <h2 className="typo-section-heading">
            Climber Identity & Default Timezone
          </h2>

          {saveMessage && (
            <div
              role="status"
              className="p-4 rounded-xl bg-[#E3F6F1] border border-[#9FE0CE] typo-label text-[#167A70]"
            >
              {saveMessage}
            </div>
          )}
          {saveError && (
            <div
              role="alert"
              className="p-4 rounded-xl bg-[#FDF2F2] border border-[#F5B7B7] typo-label text-[#A82020]"
            >
              {saveError}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4">
            <div className="space-y-2">
              <label
                htmlFor="settings-display-name"
                className="block text-sm font-semibold text-[#17324D]"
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
                className="w-full min-h-[48px] px-4 py-2 bg-[#FFFFFF] border border-[#D6F0FF] rounded-xl text-sm text-[#17324D]"
              />
              {errors.displayName && (
                <p
                  id="settings-display-name-error"
                  role="alert"
                  className="typo-label text-[#A82020]"
                >
                  {errors.displayName.message}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <label
                htmlFor="settings-timezone"
                className="block text-sm font-semibold text-[#17324D]"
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
                className="w-full min-h-[48px] px-4 py-2 bg-[#FFFFFF] border border-[#D6F0FF] rounded-xl text-sm text-[#17324D]"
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
                  className="typo-label text-[#A82020]"
                >
                  {errors.timezone.message}
                </p>
              )}
            </div>
          </div>

          <div className="pt-4 border-t border-[#D6F0FF] flex items-center justify-end">
            <button
              type="submit"
              disabled={isSubmitting}
              className="mtn-btn-primary min-h-[48px] px-6 rounded-xl transition-all inline-flex items-center gap-2 cursor-pointer"
            >
              {isSubmitting && (
                <span
                  aria-hidden="true"
                  className="w-4 h-4 rounded-full border-2 border-white border-t-transparent animate-spin"
                />
              )}
              <span>
                {isSubmitting ? 'Saving...' : 'Save Identity Settings'}
              </span>
            </button>
          </div>
        </form>

        {/* Privacy, Safety Disclaimer & Account Data Deletion */}
        <section className="mtn-col-full mtn-card p-4 min-[1120px]:p-6 space-y-4">
          <h2 className="typo-section-heading">
            Privacy, Data Ownership & Self-Tracking Notice
          </h2>
          <p className="typo-body mtn-prose text-[#405D75]">
            <strong className="text-[#17324D]">Private by default:</strong> Your
            habits, challenges, daily journal reflections, and check-ins are
            strictly scoped to your account ID (`user_id`) and never appear in
            public URLs, social feeds, or leaderboards.
          </p>
          <p className="typo-body mtn-prose text-[#405D75]">
            <strong className="text-[#17324D]">Self-tracking disclaimer:</strong>{' '}
            MOUNTAIN 66 is a personal motivational self-tracking tool. The
            66-unit framework is not medical, psychological, diagnostic, or
            addiction-treatment care, and does not guarantee behavior change in
            a fixed timeline.
          </p>

          <div className="pt-4 border-t border-[#D6F0FF] flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setConfirmSignOutOpen(true)}
              data-testid="open-signout-modal-btn"
              className="mtn-btn-surface min-h-[48px] px-4 rounded-xl transition-colors cursor-pointer"
            >
              {isDemoMode ? 'Exit Demo Sandbox' : 'Sign Out'}
            </button>

            <button
              type="button"
              onClick={() => setConfirmDeleteOpen(true)}
              data-testid="open-delete-account-modal-btn"
              className="min-h-[48px] px-4 text-sm font-semibold text-[#A82020] bg-[#FDF2F2] hover:bg-[#FCE4E4] border border-[#F5B7B7] rounded-xl transition-colors cursor-pointer"
            >
              Delete All Account & Habit Data
            </button>
          </div>
        </section>
      </div>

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
    </ResponsivePageShell>
  );
};

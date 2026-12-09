import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigate } from 'react-router-dom';
import { ResponsivePageShell } from '../components/layout/ResponsiveLayout.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import {
  CreateChallengeInput,
  createChallengeSchema,
} from '../lib/validation/schemas.ts';
import {
  COMMON_TIMEZONES,
  getBrowserTimezone,
} from '../lib/dates/timezone.ts';
import { UtmHiddenFields } from '../lib/utm.ts';
import { ChallengeRecord } from '../types/mountain.ts';

export const OnboardingPage: React.FC = () => {
  const { apiFetch, profile } = useAuth();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);
  const [createdSuccessMsg, setCreatedSuccessMsg] = useState<string | null>(
    null,
  );

  const suggestedTimezone =
    profile?.timezone || getBrowserTimezone('Asia/Kolkata');

  const {
    register,
    handleSubmit,
    watch,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CreateChallengeInput>({
    resolver: zodResolver(createChallengeSchema),
    defaultValues: {
      name: '',
      description: '',
      successCriteria: '',
      timezone: suggestedTimezone,
      reminderEnabled: false,
      reminderTime: '20:00',
      seedHistoricalDemo: false,
    },
  });

  const reminderEnabled = watch('reminderEnabled');

  const onSubmit = async (values: CreateChallengeInput) => {
    setServerError(null);
    setCreatedSuccessMsg(null);
    try {
      await apiFetch<{ challenge: ChallengeRecord }>('/api/challenges', {
        method: 'POST',
        body: JSON.stringify(values),
      });
      setCreatedSuccessMsg(
        '66-Unit Mountain created! Next step: open your dashboard to inspect your 3D peak and log your first check-in.',
      );
      reset();
      navigate('/dashboard');
    } catch (error: unknown) {
      setServerError(
        error instanceof Error
          ? error.message
          : 'Failed to create your 66-unit mountain challenge.',
      );
    }
  };

  const timezoneOptions = Array.from(
    new Set([suggestedTimezone, ...COMMON_TIMEZONES]),
  );

  return (
    <ResponsivePageShell>
      <div className="mtn-grid items-start" data-testid="onboarding-responsive-grid">
        <header className="mtn-col-full space-y-2 pb-6 border-b border-[#D6F0FF]">
          <div className="typo-label text-[#287FC0]">
            Challenge Onboarding · 66 Initial Mountain Units
          </div>
          <h1 className="typo-page-heading">
            Define Your 66-Unit Mountain Challenge
          </h1>
          <p className="typo-body mtn-prose">
            Set a clear, unmistakable daily standard so you always know at the
            end of the day whether you stayed on track or experienced a setback.
          </p>
        </header>

        {/* Left Column on Tablet/Desktop: Explanation of the Three Day States (4 cols mobile, 3 cols tablet, 4 cols desktop) */}
        <aside
          aria-label="How daily check-ins affect your mountain"
          className="mtn-col-list space-y-4"
        >
          <div className="mtn-card p-4 space-y-2">
            <div className="typo-label text-[#167A70] font-semibold">
              1 · Stayed on Track (-1 Unit)
            </div>
            <p className="text-xs text-[#405D75] leading-relaxed">
              Removes 1 unit from your mountain (never below 0) and adds 1 to
              your cumulative successful days.
            </p>
          </div>
          <div className="mtn-card p-4 space-y-2">
            <div className="typo-label text-[#58738A] font-semibold">
              2 · Had a Setback (+1 Unit)
            </div>
            <p className="text-xs text-[#405D75] leading-relaxed">
              Adds 1 unit to your mountain and increments your setback count,
              without ever erasing your past successful days.
            </p>
          </div>
          <div className="mtn-card p-4 space-y-2">
            <div className="typo-label text-[#287FC0] font-semibold">
              3 · No Check-in (0 Change)
            </div>
            <p className="text-xs text-[#405D75] leading-relaxed">
              Missed days remain marked as “No check-in” on your calendar and do
              not automatically count as a relapse.
            </p>
          </div>
        </aside>

        {/* Right Column on Tablet/Desktop: Constrained-width Form (4 cols mobile, 5 cols tablet, 8 cols desktop) */}
        <form
          onSubmit={handleSubmit(onSubmit)}
          noValidate
          className="mtn-col-detail mtn-card p-4 min-[1120px]:p-6 space-y-6"
        >
          <UtmHiddenFields />

          {serverError && (
            <div
              role="alert"
              className="p-4 rounded-2xl bg-[#FFF5F5] border border-[#FCA5A5] text-xs text-[#991B1B] space-y-1"
            >
              <strong className="font-semibold block">
                Unable to Create Challenge:
              </strong>
              <span>{serverError}</span>
            </div>
          )}

          {createdSuccessMsg && (
            <div
              role="status"
              className="p-4 rounded-2xl bg-[#EAF7FF] border border-[#78C6FF] text-xs font-medium text-[#167A70]"
            >
              {createdSuccessMsg}
            </div>
          )}

          <div className="space-y-2">
            <label
              htmlFor="habit-name"
              className="block text-sm font-heading font-semibold text-[#17324D]"
            >
              Habit or Challenge Name
            </label>
            <input
              id="habit-name"
              type="text"
              aria-invalid={Boolean(errors.name)}
              aria-describedby={errors.name ? 'habit-name-error' : undefined}
              placeholder="e.g., No Late-Night Sugar, Mindful Screen Sunset, Daily 30m Walk"
              {...register('name')}
              className="w-full min-h-[48px] px-4 py-2 bg-[#F5FBFF] border border-[#D6F0FF] rounded-xl text-[15px] text-[#17324D] placeholder-[#58738A] focus:outline-none focus:border-[#287FC0]"
            />
            {errors.name && (
              <p
                id="habit-name-error"
                role="alert"
                className="text-xs font-medium text-[#991B1B]"
              >
                {errors.name.message}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <label
              htmlFor="success-criteria"
              className="block text-sm font-heading font-semibold text-[#17324D]"
            >
              What counts as a successful day?
            </label>
            <p className="typo-label">
              Write an observable daily rule so there is zero ambiguity at
              check-in time.
            </p>
            <textarea
              id="success-criteria"
              rows={2}
              aria-invalid={Boolean(errors.successCriteria)}
              aria-describedby={
                errors.successCriteria ? 'success-criteria-error' : undefined
              }
              placeholder="e.g., No refined sweets after dinner and kitchen closed by 9:00 PM."
              {...register('successCriteria')}
              className="w-full min-h-[72px] p-4 bg-[#F5FBFF] border border-[#D6F0FF] rounded-xl text-[15px] text-[#17324D] placeholder-[#58738A] focus:outline-none focus:border-[#287FC0]"
            />
            {errors.successCriteria && (
              <p
                id="success-criteria-error"
                role="alert"
                className="text-xs font-medium text-[#991B1B]"
              >
                {errors.successCriteria.message}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <label
              htmlFor="habit-description"
              className="block text-sm font-heading font-semibold text-[#17324D]"
            >
              Personal Motivation / Notes (Optional)
            </label>
            <input
              id="habit-description"
              type="text"
              aria-invalid={Boolean(errors.description)}
              aria-describedby={
                errors.description ? 'habit-description-error' : undefined
              }
              placeholder="Why this mountain matters to you right now..."
              {...register('description')}
              className="w-full min-h-[48px] px-4 py-2 bg-[#F5FBFF] border border-[#D6F0FF] rounded-xl text-[15px] text-[#17324D] placeholder-[#58738A] focus:outline-none focus:border-[#287FC0]"
            />
            {errors.description && (
              <p
                id="habit-description-error"
                role="alert"
                className="text-xs font-medium text-[#991B1B]"
              >
                {errors.description.message}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 min-[680px]:grid-cols-2 gap-6 pt-4 border-t border-[#D6F0FF]">
            <div className="space-y-2">
              <label
                htmlFor="challenge-timezone"
                className="block text-sm font-heading font-semibold text-[#17324D]"
              >
                Challenge Timezone (IANA)
              </label>
              <p className="typo-label">
                Determines your local midnight boundary for daily check-ins.
              </p>
              <select
                id="challenge-timezone"
                aria-invalid={Boolean(errors.timezone)}
                aria-describedby={
                  errors.timezone ? 'challenge-timezone-error' : undefined
                }
                {...register('timezone')}
                className="w-full min-h-[48px] px-4 py-2 bg-[#F5FBFF] border border-[#D6F0FF] rounded-xl text-[15px] text-[#17324D] focus:outline-none focus:border-[#287FC0]"
              >
                {timezoneOptions.map((tz) => (
                  <option key={tz} value={tz}>
                    {tz}
                  </option>
                ))}
              </select>
              {errors.timezone && (
                <p
                  id="challenge-timezone-error"
                  role="alert"
                  className="text-xs font-medium text-[#991B1B]"
                >
                  {errors.timezone.message}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <span className="block text-sm font-heading font-semibold text-[#17324D]">
                Daily Check-in Reminder (Optional)
              </span>
              <p className="typo-label">
                Uses neutral wording (“Your daily check-in is ready”).
              </p>
              <div className="flex flex-wrap items-center gap-4">
                <label className="min-h-[48px] inline-flex items-center gap-2 text-sm text-[#17324D] font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    {...register('reminderEnabled')}
                    className="w-5 h-5 rounded border-[#D6F0FF] bg-[#F5FBFF] text-[#287FC0]"
                  />
                  <span>Enable in-app reminder</span>
                </label>

                {reminderEnabled && (
                  <input
                    type="time"
                    aria-label="Reminder time"
                    {...register('reminderTime')}
                    className="min-h-[48px] px-3 py-2 bg-[#F5FBFF] border border-[#D6F0FF] rounded-xl text-sm text-[#17324D] font-stats"
                  />
                )}
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-[#D6F0FF] flex flex-wrap items-center justify-between gap-4">
            <div className="typo-label">
              Starting elevation:{' '}
              <strong className="text-[#17324D] font-stats">66 units</strong> ·
              Deterministic procedural terrain seed
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => navigate('/dashboard')}
                className="min-h-[48px] px-4 py-2 rounded-xl mtn-btn-surface cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="min-h-[48px] px-6 py-2.5 rounded-xl mtn-btn-primary inline-flex items-center gap-2 cursor-pointer"
              >
                {isSubmitting && (
                  <span
                    aria-hidden="true"
                    className="w-4 h-4 rounded-full border-2 border-[#FFFFFF] border-t-transparent animate-spin"
                  />
                )}
                <span>
                  {isSubmitting
                    ? 'Generating 66-Unit Mountain...'
                    : 'Create 66-Unit Mountain'}
                </span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </ResponsivePageShell>
  );
};

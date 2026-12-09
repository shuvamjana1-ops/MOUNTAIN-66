import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigate } from 'react-router-dom';
import { TopNav } from '../components/layout/TopNav.tsx';
import { SiteFooter } from '../components/layout/SiteFooter.tsx';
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
    <div className="min-h-screen bg-[#090E16] text-slate-100 flex flex-col">
      <TopNav />

      <main
        id="main-content"
        className="flex-1 max-w-4xl w-full mx-auto px-6 py-10"
      >
        <div className="mb-8">
          <div className="text-xs font-mono text-emerald-400">
            Challenge Onboarding · 66 Initial Mountain Units
          </div>
          <h1 className="text-3xl font-bold text-white mt-1.5">
            Define Your 66-Unit Mountain Challenge
          </h1>
          <p className="text-sm text-slate-300 mt-2 max-w-2xl leading-relaxed">
            Set a clear, unmistakable daily standard so you always know at the
            end of the day whether you met your goal or experienced a setback.
          </p>
        </div>

        {/* Explanation of the Three Day States before starting */}
        <section
          aria-label="How daily check-ins affect your mountain"
          className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8"
        >
          <div className="bg-[#0D1520] border border-slate-800 rounded-xl p-4">
            <div className="text-xs font-mono text-emerald-400">
              1 · Successful Day (-1 Unit)
            </div>
            <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
              Removes 1 unit from your mountain (never below 0) and adds 1 to
              your cumulative successful days.
            </p>
          </div>
          <div className="bg-[#0D1520] border border-slate-800 rounded-xl p-4">
            <div className="text-xs font-mono text-amber-400">
              2 · Reported Setback (+1 Unit)
            </div>
            <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
              Adds 1 unit to your mountain and increments your setback count,
              without ever erasing your past successful days.
            </p>
          </div>
          <div className="bg-[#0D1520] border border-slate-800 rounded-xl p-4">
            <div className="text-xs font-mono text-slate-400">
              3 · No Check-in (0 Change)
            </div>
            <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
              Missed days remain marked as “No check-in” on your calendar and do
              not automatically count as a relapse.
            </p>
          </div>
        </section>

        <form
          onSubmit={handleSubmit(onSubmit)}
          noValidate
          className="bg-[#0D1520] border border-slate-800 rounded-xl p-6 sm:p-8 space-y-6"
        >
          <UtmHiddenFields />

          {serverError && (
            <div
              role="alert"
              className="p-3.5 rounded-lg bg-red-950/60 border border-red-800 text-xs text-red-200"
            >
              <strong className="font-semibold block mb-0.5">
                Unable to Create Challenge:
              </strong>
              {serverError}
            </div>
          )}

          {createdSuccessMsg && (
            <div
              role="status"
              className="p-3.5 rounded-lg bg-emerald-950/60 border border-emerald-700 text-xs text-emerald-200"
            >
              {createdSuccessMsg}
            </div>
          )}

          <div>
            <label
              htmlFor="habit-name"
              className="block text-sm font-semibold text-slate-100"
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
              className="mt-2 w-full min-h-[44px] px-3.5 py-2.5 bg-[#090E16] border border-slate-700 rounded-lg text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-400"
            />
            {errors.name && (
              <p
                id="habit-name-error"
                role="alert"
                className="text-xs text-red-400 mt-1.5"
              >
                {errors.name.message}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="success-criteria"
              className="block text-sm font-semibold text-slate-100"
            >
              What counts as a successful day?
            </label>
            <p className="text-xs text-slate-400 mt-0.5">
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
              className="mt-2 w-full px-3.5 py-2.5 bg-[#090E16] border border-slate-700 rounded-lg text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-400"
            />
            {errors.successCriteria && (
              <p
                id="success-criteria-error"
                role="alert"
                className="text-xs text-red-400 mt-1.5"
              >
                {errors.successCriteria.message}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="habit-description"
              className="block text-sm font-semibold text-slate-100"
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
              className="mt-2 w-full min-h-[44px] px-3.5 py-2.5 bg-[#090E16] border border-slate-700 rounded-lg text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-400"
            />
            {errors.description && (
              <p
                id="habit-description-error"
                role="alert"
                className="text-xs text-red-400 mt-1.5"
              >
                {errors.description.message}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-2 border-t border-slate-800/80">
            <div>
              <label
                htmlFor="challenge-timezone"
                className="block text-sm font-semibold text-slate-100"
              >
                Challenge Timezone (IANA)
              </label>
              <p className="text-xs text-slate-400 mt-0.5">
                Determines your local midnight boundary for daily check-ins.
              </p>
              <select
                id="challenge-timezone"
                aria-invalid={Boolean(errors.timezone)}
                aria-describedby={
                  errors.timezone ? 'challenge-timezone-error' : undefined
                }
                {...register('timezone')}
                className="mt-2 w-full min-h-[44px] px-3.5 py-2.5 bg-[#090E16] border border-slate-700 rounded-lg text-sm text-white focus:outline-none focus:border-emerald-400"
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
                  className="text-xs text-red-400 mt-1.5"
                >
                  {errors.timezone.message}
                </p>
              )}
            </div>

            <div>
              <span className="block text-sm font-semibold text-slate-100">
                Daily Check-in Reminder (Optional)
              </span>
              <p className="text-xs text-slate-400 mt-0.5">
                Uses neutral wording (“Your daily check-in is ready”).
              </p>
              <div className="mt-3 flex items-center gap-4">
                <label className="inline-flex items-center gap-2 text-sm text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    {...register('reminderEnabled')}
                    className="rounded border-slate-700 bg-[#090E16] text-emerald-500 focus:ring-emerald-500"
                  />
                  <span>Enable in-app reminder</span>
                </label>

                {reminderEnabled && (
                  <input
                    type="time"
                    aria-label="Reminder time"
                    {...register('reminderTime')}
                    className="min-h-[40px] px-2.5 py-1.5 bg-[#090E16] border border-slate-700 rounded-lg text-xs text-white font-mono"
                  />
                )}
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-4">
            <div className="text-xs text-slate-400">
              Starting elevation:{' '}
              <strong className="text-slate-200 font-mono">66 units</strong> ·
              Deterministic procedural terrain seed
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => navigate('/dashboard')}
                className="min-h-[44px] px-4 py-2.5 text-xs font-medium text-slate-300 hover:text-white bg-slate-800/80 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="min-h-[44px] px-5 py-2.5 text-sm font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 disabled:opacity-50 rounded-lg transition-colors inline-flex items-center gap-2 cursor-pointer"
              >
                {isSubmitting && (
                  <span
                    aria-hidden="true"
                    className="w-4 h-4 rounded-full border-2 border-slate-950 border-t-transparent animate-spin"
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
      </main>

      <SiteFooter />
    </div>
  );
};

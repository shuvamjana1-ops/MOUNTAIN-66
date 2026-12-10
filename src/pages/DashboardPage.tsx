import React, { Suspense, useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ExpandableSection,
  ResponsivePageShell,
} from '../components/layout/ResponsiveLayout.tsx';
import { NotificationSettingsPanel } from '../components/notifications/NotificationSettingsPanel.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import {
  calculateProgressMetrics,
  ACHIEVEMENT_MILESTONES,
  CARVED_UNIT_MILESTONES,
  evaluateCarvedUnitMilestones,
} from '../engine/progress-engine.ts';
import { CarvedMilestoneBadges } from '../components/mountain/CarvedMilestoneBadges.tsx';
import { useDailyReminderScheduler } from '../hooks/useDailyReminderScheduler.ts';
import {
  addDaysToLocalDate,
  calculateChallengeDayNumber,
  listLocalDatesBetween,
} from '../lib/dates/timezone.ts';
import {
  AchievementRecord,
  ChallengeAnalyticsSummary,
  ChallengeRecord,
  CheckinCorrectionRecord,
  CheckinResult,
  DailyCheckinRecord,
} from '../types/mountain.ts';

import MountainViewport3D from '../components/mountain/MountainViewport3D.tsx';

interface ChallengeDetailResponse {
  challenge: ChallengeRecord;
  checkins: DailyCheckinRecord[];
  achievements: AchievementRecord[];
  corrections: CheckinCorrectionRecord[];
  todayLocalDate: string;
  todayCheckin: DailyCheckinRecord | null;
  analytics: ChallengeAnalyticsSummary;
}

const JOURNAL_PROMPTS: ReadonlyArray<string> = [
  'Stayed consistent with my evening routine and felt calm.',
  'Paused for a 5-minute walk when urges appeared.',
  'Long workday caused a setback; preparing a simpler plan for tomorrow.',
];

export const DashboardPage: React.FC = () => {
  const { apiFetch, isDemoMode, enterDemoSandbox, profile } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const requestedChallengeId = searchParams.get('challengeId');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [detail, setDetail] = useState<ChallengeDetailResponse | null>(null);

  // Check-in confirmation & daily journaling state
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [pendingAction, setPendingAction] = useState<CheckinResult | null>(
    null,
  );
  const [checkinNote, setCheckinNote] = useState<string>('');
  const [submittingCheckin, setSubmittingCheckin] = useState(false);
  const [checkinFeedback, setCheckinFeedback] = useState<{
    type: 'success' | 'conflict' | 'error';
    message: string;
  } | null>(null);
  const [last3dBanner, setLast3dBanner] = useState<string | null>(null);
  const [newlyUnlockedBadges, setNewlyUnlockedBadges] = useState<string[]>([]);

  // Editing journal note on an already-logged day
  const [editingNoteText, setEditingNoteText] = useState<string>('');
  const [isEditingExistingNote, setIsEditingExistingNote] = useState(false);
  const [savingExistingNote, setSavingExistingNote] = useState(false);

  // Transparent correction modal/panel state
  const [showCorrectionForm, setShowCorrectionForm] = useState(false);
  const [correctionReason, setCorrectionReason] = useState('');
  const [submittingCorrection, setSubmittingCorrection] = useState(false);

  const { activeReminderBanner, dismissReminderBanner } =
    useDailyReminderScheduler({
      reminderEnabled: profile?.reminderEnabled ?? false,
      reminderTime: profile?.reminderTime ?? '20:00',
      timezone:
        detail?.challenge.timezone || profile?.timezone || 'Asia/Kolkata',
      hasCheckedInToday: Boolean(detail?.todayCheckin),
    });

  const profileId = profile?.id;

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      if (!profileId && searchParams.get('autostart') === '1') {
        await enterDemoSandbox();
      }

      const listData = await apiFetch<{ challenges: ChallengeRecord[] }>(
        '/api/challenges',
      );
      if (listData.challenges.length === 0) {
        setDetail(null);
        setLoading(false);
        return;
      }

      const target =
        listData.challenges.find((c) => c.id === requestedChallengeId) ||
        listData.challenges.find((c) => c.status === 'active') ||
        listData.challenges[0];

      const fullDetail = await apiFetch<ChallengeDetailResponse>(
        `/api/challenges/${target.id}`,
      );
      setDetail(fullDetail);
      setSelectedDate((prev) => prev || fullDetail.todayLocalDate);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Failed to load dashboard data.',
      );
    } finally {
      setLoading(false);
    }
  }, [
    apiFetch,
    enterDemoSandbox,
    profileId,
    requestedChallengeId,
    searchParams,
  ]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleConfirmCheckin = async () => {
    if (!detail || !pendingAction) return;
    setSubmittingCheckin(true);
    setCheckinFeedback(null);

    const targetDate = selectedDate || detail.todayLocalDate;

    try {
      const prevTypes = new Set(
        detail.achievements.map((a) => a.achievementType),
      );
      const updated = await apiFetch<
        ChallengeDetailResponse & {
          latestCheckin: DailyCheckinRecord;
          unlockedAchievements?: string[];
        }
      >(`/api/challenges/${detail.challenge.id}/checkins`, {
        method: 'POST',
        body: JSON.stringify({
          result: pendingAction,
          localDate: targetDate,
          note: checkinNote,
        }),
      });

      const freshlyUnlockedCarved = (updated.unlockedAchievements || []).filter(
        (t) => t.startsWith('carved_') && !prevTypes.has(t),
      );
      setNewlyUnlockedBadges(freshlyUnlockedCarved);

      // Update state ONLY after server/database confirms transaction
      setDetail(updated);
      const actionVerb =
        pendingAction === 'success'
          ? `Goal met (-1 unit) · Mountain carved to ${updated.challenge.remainingUnits} units`
          : `Setback logged (+1 unit) · Mountain adjusted to ${updated.challenge.remainingUnits} units (history preserved)`;

      const rewardCallout =
        freshlyUnlockedCarved.length > 0
          ? ` · Reward badge unlocked: ${freshlyUnlockedCarved
              .map(
                (t) =>
                  CARVED_UNIT_MILESTONES.find((m) => m.type === t)?.title || t,
              )
              .join(', ')}`
          : '';

      setLast3dBanner(`${actionVerb}${rewardCallout}`);
      setCheckinFeedback({
        type: 'success',
        message: `Confirmed for ${targetDate}: ${actionVerb}${rewardCallout}.`,
      });
      setPendingAction(null);
      setCheckinNote('');
    } catch (err: unknown) {
      const errObj = err as Error & { code?: string; status?: number };
      const isDuplicate =
        errObj.code === 'DUPLICATE_CHECKIN' || errObj.status === 409;
      setCheckinFeedback({
        type: isDuplicate ? 'conflict' : 'error',
        message: errObj.message || 'Check-in could not be saved.',
      });
      setPendingAction(null);
    } finally {
      setSubmittingCheckin(false);
    }
  };

  const handleSaveExistingJournalNote = async (
    e: React.FormEvent,
    checkinId: string,
  ) => {
    e.preventDefault();
    if (!detail) return;
    setSavingExistingNote(true);
    try {
      const updated = await apiFetch<ChallengeDetailResponse>(
        `/api/challenges/${detail.challenge.id}/checkins/${checkinId}/note`,
        {
          method: 'PATCH',
          body: JSON.stringify({ note: editingNoteText }),
        },
      );
      setDetail(updated);
      setIsEditingExistingNote(false);
      setCheckinFeedback({
        type: 'success',
        message: 'Daily reflection journal note saved to PostgreSQL.',
      });
    } catch (err: unknown) {
      setCheckinFeedback({
        type: 'error',
        message:
          err instanceof Error
            ? err.message
            : 'Failed to save reflection note.',
      });
    } finally {
      setSavingExistingNote(false);
    }
  };

  const handleCorrectCheckin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail) return;
    const targetDate = selectedDate || detail.todayLocalDate;
    const existingForDate = detail.checkins.find(
      (c) => c.localDate === targetDate,
    );
    if (!existingForDate) return;

    const newResult: CheckinResult =
      existingForDate.result === 'success' ? 'relapse' : 'success';

    setSubmittingCorrection(true);
    setCheckinFeedback(null);
    try {
      const updated = await apiFetch<ChallengeDetailResponse>(
        `/api/challenges/${detail.challenge.id}/corrections`,
        {
          method: 'POST',
          body: JSON.stringify({
            localDate: targetDate,
            newResult,
            reason:
              correctionReason.trim() ||
              'User requested check-in correction via dashboard audit flow.',
          }),
        },
      );
      setDetail(updated);
      setShowCorrectionForm(false);
      setCorrectionReason('');
      const msg = `Corrected ${targetDate} from ${existingForDate.result} to ${newResult} · Remaining units now ${updated.challenge.remainingUnits}.`;
      setLast3dBanner(msg);
      setCheckinFeedback({
        type: 'success',
        message: msg,
      });
    } catch (err: unknown) {
      setCheckinFeedback({
        type: 'error',
        message:
          err instanceof Error ? err.message : 'Failed to apply correction.',
      });
    } finally {
      setSubmittingCorrection(false);
    }
  };

  const handleResetDemo = async () => {
    setLoading(true);
    setCheckinFeedback(null);
    setLast3dBanner(null);
    try {
      const res = await apiFetch<{ challenge: ChallengeRecord }>(
        '/api/demo/reset',
        { method: 'POST' },
      );
      const fullDetail = await apiFetch<ChallengeDetailResponse>(
        `/api/challenges/${res.challenge.id}`,
      );
      setDetail(fullDetail);
      setSelectedDate(fullDetail.todayLocalDate);
      setPendingAction(null);
      setCheckinFeedback({
        type: 'success',
        message:
          'Demo challenge reset to 66 initial units with 0 successes and 0 setbacks.',
      });
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Failed to reset demo challenge.',
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSeedPreviousStreak = async () => {
    if (!detail) return;
    setSubmittingCheckin(true);
    setCheckinFeedback(null);
    try {
      const updated = await apiFetch<ChallengeDetailResponse>(
        `/api/challenges/${detail.challenge.id}/seed-streak`,
        {
          method: 'POST',
          body: JSON.stringify({ daysCount: 3 }),
        },
      );
      setDetail(updated);
      const msg = `Previous days streak history saved (${updated.analytics.currentSuccessStreak}-day streak · ${updated.challenge.remainingUnits} units remaining).`;
      setLast3dBanner(msg);
      setCheckinFeedback({
        type: 'success',
        message: msg,
      });
    } catch (err: unknown) {
      setCheckinFeedback({
        type: 'error',
        message:
          err instanceof Error
            ? err.message
            : 'Failed to save previous days streak history.',
      });
    } finally {
      setSubmittingCheckin(false);
    }
  };

  if (loading) {
    return (
      <ResponsivePageShell>
        <div className="mtn-grid animate-pulse">
          <div className="mtn-col-full h-10 w-64 bg-[#D6F0FF] rounded-xl" />
          <div className="mtn-col-mountain h-[340px] sm:h-[460px] bg-[#EAF7FF] rounded-2xl border border-[#D6F0FF]" />
          <div className="mtn-col-checkin h-[340px] sm:h-[460px] bg-[#FFFFFF] rounded-2xl border border-[#D6F0FF]" />
        </div>
      </ResponsivePageShell>
    );
  }

  if (error) {
    return (
      <ResponsivePageShell>
        <div role="alert" className="mtn-card p-6 space-y-4 max-w-2xl">
          <h1 className="typo-section-heading">
            Unable to Load Mountain Dashboard
          </h1>
          <p className="typo-body">{error}</p>
          <button
            type="button"
            onClick={loadDashboard}
            className="min-h-[48px] px-4 py-2 rounded-xl mtn-btn-primary cursor-pointer"
          >
            Retry Connection
          </button>
        </div>
      </ResponsivePageShell>
    );
  }

  if (!detail) {
    return (
      <ResponsivePageShell>
        <div className="mtn-card p-6 text-center space-y-4 max-w-xl mx-auto">
          <div className="typo-label text-[#287FC0]">
            Base Camp · No Active Mountain
          </div>
          <h1 className="typo-page-heading">
            Begin Your First 66-Unit Mountain
          </h1>
          <p className="typo-body mx-auto">
            Define a personal habit goal and clear daily success criteria to
            generate your procedural 3D mountain.
          </p>
          <button
            type="button"
            onClick={() => navigate('/onboarding')}
            className="min-h-[48px] px-6 py-3 rounded-xl mtn-btn-primary cursor-pointer"
          >
            Create 66-Unit Challenge
          </button>
        </div>
      </ResponsivePageShell>
    );
  }

  const { challenge, checkins, achievements, todayLocalDate, analytics } =
    detail;
  const progress = calculateProgressMetrics(
    challenge.remainingUnits,
    challenge.initialUnits,
  );
  const challengeDayNum = calculateChallengeDayNumber(
    challenge.startDate,
    todayLocalDate,
  );

  const windowDates = listLocalDatesBetween(
    addDaysToLocalDate(todayLocalDate, -4),
    todayLocalDate,
  ).reverse();
  const activeDate = selectedDate || todayLocalDate;
  const checkinForActiveDate =
    checkins.find((c) => c.localDate === activeDate) || null;

  return (
    <ResponsivePageShell activeChallengeId={challenge.id}>
      {/* Scheduled Local-Time Reminder Notification Banner */}
      {activeReminderBanner && (
        <div
          role="status"
          data-testid="active-scheduled-reminder-banner"
          className="mtn-card-ice p-4 flex flex-wrap items-center justify-between gap-4"
        >
          <div className="space-y-2">
            <div className="typo-label text-[#287FC0]">
              {activeReminderBanner.title} · Scheduled for{' '}
              {profile?.reminderTime} ({challenge.timezone})
            </div>
            <p className="typo-body text-[#17324D] font-medium">
              {activeReminderBanner.body}
            </p>
          </div>
          <button
            type="button"
            onClick={dismissReminderBanner}
            className="min-h-[48px] px-4 py-2 text-xs font-semibold text-[#17324D] bg-[#FFFFFF] hover:bg-[#BCE7FF] border border-[#D6F0FF] rounded-xl cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Content-Driven 4 / 8 / 12 Column Dashboard Grid */}
      <div className="mtn-grid">
        {/* 1. Dashboard Header & Daily Streak Badge (Full Grid Span) */}
        <section className="mtn-col-full flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-6 border-b border-[#D6F0FF]">
          <div className="space-y-2 min-w-0">
            <div className="flex flex-wrap items-center gap-2 typo-label font-stats">
              <span className="text-[#287FC0] font-semibold">
                Welcome back, {profile?.displayName || 'Climber'}
              </span>
              <span aria-hidden="true">·</span>
              <span>Day {challengeDayNum} of Journey</span>
              <span aria-hidden="true">·</span>
              <span>Timezone {challenge.timezone}</span>
              <span aria-hidden="true">·</span>
              <span>Local Date {todayLocalDate}</span>
              <span aria-hidden="true">·</span>
              <span
                className={
                  challenge.status === 'completed'
                    ? 'text-[#167A70] font-semibold'
                    : 'text-[#58738A]'
                }
              >
                Status:{' '}
                {challenge.status === 'completed' ? 'Completed' : 'Active'}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <h1 className="typo-page-heading">
                {challenge.habit?.name || 'Active Mountain Challenge'}
              </h1>

              {/* Visual Daily Streak Counter Badge */}
              <div
                data-testid="daily-streak-badge"
                role="status"
                aria-label={`Current daily streak: ${analytics.currentSuccessStreak} ${analytics.currentSuccessStreak === 1 ? 'day' : 'days'}. Best streak: ${analytics.longestSuccessStreak} ${analytics.longestSuccessStreak === 1 ? 'day' : 'days'}.`}
                className={`min-h-[48px] inline-flex items-center gap-2 px-4 py-2 rounded-2xl border shadow-xs transition-colors ${
                  analytics.currentSuccessStreak > 0
                    ? 'bg-[#EAF7FF] border-[#78C6FF] text-[#17324D]'
                    : 'bg-[#FFFFFF] border-[#D6F0FF] text-[#405D75]'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                    analytics.currentSuccessStreak > 0
                      ? 'bg-[#78C6FF]/25 text-[#287FC0]'
                      : 'bg-[#EAF7FF] text-[#58738A]'
                  }`}
                >
                  <svg
                    className="w-4 h-4"
                    viewBox="0 0 24 24"
                    fill="currentColor"
                  >
                    <path d="M12.83 2.18a1 1 0 0 0-1.66 0C9.1 5.26 6 9.65 6 13.5A6 6 0 0 0 18 13.5c0-3.85-3.1-8.24-5.17-11.32ZM12 17.5a3.5 3.5 0 0 1-3.5-3.5c0-1.68 1.48-4.13 3.5-6.97 2.02 2.84 3.5 5.29 3.5 6.97a3.5 3.5 0 0 1-3.5 3.5Z" />
                  </svg>
                </span>
                <div className="leading-tight">
                  <div className="flex items-baseline gap-1.5">
                    <span
                      data-testid="daily-streak-count"
                      className="font-stats text-lg font-extrabold text-[#17324D]"
                    >
                      {analytics.currentSuccessStreak}
                    </span>
                    <span className="font-heading text-xs font-bold text-[#287FC0]">
                      {analytics.currentSuccessStreak === 1 ? 'Day' : 'Days'}{' '}
                      Streak
                    </span>
                  </div>
                  <div className="text-[11px] font-medium text-[#58738A] font-stats">
                    Best: {analytics.longestSuccessStreak}d · Cumulative:{' '}
                    {challenge.successfulDays}d
                  </div>
                </div>
              </div>
            </div>

            {challenge.habit?.successCriteria && (
              <p className="typo-body">
                <span className="text-[#58738A] font-medium">
                  Daily Success Criteria:
                </span>{' '}
                {challenge.habit.successCriteria}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {isDemoMode && (
              <button
                type="button"
                onClick={handleResetDemo}
                className="min-h-[48px] px-4 py-2 rounded-xl mtn-btn-surface whitespace-nowrap shrink-0 cursor-pointer"
              >
                Reset Demo to 66 Units
              </button>
            )}
            <Link
              to={`/history/${challenge.id}`}
              className="min-h-[48px] inline-flex items-center px-4 py-2 rounded-xl mtn-btn-surface whitespace-nowrap shrink-0"
            >
              Journey History
            </Link>
            <Link
              to={`/analytics/${challenge.id}`}
              className="min-h-[48px] inline-flex items-center px-4 py-2 rounded-xl mtn-btn-surface whitespace-nowrap shrink-0"
            >
              View Analytics
            </Link>
          </div>
        </section>

        {/* 2. Primary Visual Focus: 3D Procedural Mountain Visualization
            - Mobile (4-col): order-1 so the 3D mountain is the immediate primary focus
            - Tablet (8-col) & Desktop (12-col): sits in the central left region beside check-in */}
        <div className="mtn-col-mountain order-1 min-[680px]:order-2 w-full h-[340px] min-[680px]:h-[440px] min-[1120px]:h-[560px]">
          <Suspense
            fallback={
              <div className="w-full h-full bg-[#EAF7FF] border border-[#D6F0FF] rounded-2xl flex items-center justify-center text-sm font-medium text-[#58738A]">
                Loading procedural 3D mountain terrain...
              </div>
            }
          >
            <MountainViewport3D
              seed={challenge.terrainSeed}
              remainingUnits={challenge.remainingUnits}
              initialUnits={challenge.initialUnits}
              successfulDays={challenge.successfulDays}
              relapseCount={challenge.relapseCount}
              lastActionBanner={last3dBanner}
            />
          </Suspense>
        </div>

        {/* 3. Daily Check-in & Reflection Journal Actions
            - Mobile (4-col): order-2 immediately below the 3D mountain so daily check-in is thumb-accessible
            - Tablet (8-col) & Desktop (12-col): sits beside or below the 3D mountain */}
        <div className="mtn-col-checkin order-2 min-[680px]:order-3 mtn-card p-4 sm:p-6 space-y-6">
          <div className="space-y-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="typo-label text-[#287FC0]">
                  Daily Check-in & Reflection Journal
                </span>
                <span className="typo-label font-stats">
                  1 Final Check-in / Day
                </span>
              </div>

              <h2 className="typo-section-heading">Record Your Daily Step</h2>
            </div>

            {/* Local Calendar Date Selector (48px touch targets) */}
            <div className="space-y-2">
              <span className="block typo-label text-[#17324D]">
                Check-in Date ({challenge.timezone})
              </span>
              <div className="flex flex-wrap gap-2">
                {windowDates.map((dStr) => {
                  const existing = checkins.find((c) => c.localDate === dStr);
                  const isToday = dStr === todayLocalDate;
                  const isSelected = dStr === activeDate;
                  return (
                    <button
                      key={dStr}
                      type="button"
                      onClick={() => {
                        setSelectedDate(dStr);
                        setPendingAction(null);
                        setShowCorrectionForm(false);
                        setIsEditingExistingNote(false);
                        setCheckinFeedback(null);
                      }}
                      className={`min-h-[48px] px-3 py-2 text-xs font-heading font-semibold rounded-xl border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        isSelected
                          ? 'bg-[#287FC0] text-[#FFFFFF] border-[#287FC0] shadow-xs'
                          : 'bg-[#F5FBFF] text-[#405D75] border-[#D6F0FF] hover:bg-[#EAF7FF] hover:text-[#17324D]'
                      }`}
                    >
                      {isToday ? `Today (${dStr.slice(5)})` : dStr.slice(5)}{' '}
                      {existing
                        ? existing.result === 'success'
                          ? '· Goal Met'
                          : '· Setback'
                        : '· Unlogged'}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Feedback Banner */}
            {checkinFeedback && (
              <div
                role="status"
                data-testid="checkin-feedback-banner"
                className={`p-4 rounded-2xl border text-xs font-medium leading-relaxed ${
                  checkinFeedback.type === 'success'
                    ? 'bg-[#EAF7FF] border-[#78C6FF] text-[#167A70]'
                    : checkinFeedback.type === 'conflict'
                      ? 'bg-[#EAF7FF] border-[#9DD7FF] text-[#17324D]'
                      : 'bg-[#FFF5F5] border-[#FCA5A5] text-[#991B1B]'
                }`}
              >
                {checkinFeedback.message}
              </div>
            )}

            {/* Check-in State for Active Date */}
            {challenge.status === 'completed' ? (
              <div className="p-4 bg-[#EAF7FF] border border-[#78C6FF] rounded-2xl space-y-2">
                <div className="typo-label text-[#167A70] font-semibold">
                  Challenge Completed · 0 Units Remaining
                </div>
                <p className="typo-body">
                  You carved all 66 units of this mountain down to a peaceful
                  alpine valley. Completed challenges are locked from ordinary
                  daily check-ins.
                </p>
              </div>
            ) : checkinForActiveDate ? (
              <div
                data-testid="today-checkin-complete-card"
                className="p-4 bg-[#F5FBFF] border border-[#D6F0FF] rounded-2xl space-y-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="typo-label">
                    Confirmed Record for {activeDate}
                  </span>
                  <span
                    className={`text-xs font-heading font-semibold ${
                      checkinForActiveDate.result === 'success'
                        ? 'text-[#167A70]'
                        : 'text-[#58738A]'
                    }`}
                  >
                    {checkinForActiveDate.result === 'success'
                      ? 'I stayed on track (-1 Unit)'
                      : 'Setback Logged (+1 Unit)'}
                  </span>
                </div>

                {/* Display stored journal reflection note */}
                <div
                  data-testid="saved-journal-note-display"
                  className="p-4 rounded-2xl bg-[#FFFFFF] border border-[#D6F0FF] space-y-2 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="typo-label">Daily Reflection Journal</span>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingNoteText(checkinForActiveDate.note || '');
                        setIsEditingExistingNote((prev) => !prev);
                      }}
                      className="text-[#287FC0] hover:text-[#17324D] font-semibold underline underline-offset-4 cursor-pointer"
                    >
                      {isEditingExistingNote
                        ? 'Cancel'
                        : checkinForActiveDate.note
                          ? 'Edit Note'
                          : '+ Add Journal Note'}
                    </button>
                  </div>
                  {isEditingExistingNote ? (
                    <form
                      onSubmit={(e) =>
                        handleSaveExistingJournalNote(
                          e,
                          checkinForActiveDate.id,
                        )
                      }
                      className="space-y-2"
                    >
                      <textarea
                        rows={2}
                        maxLength={280}
                        value={editingNoteText}
                        onChange={(e) => setEditingNoteText(e.target.value)}
                        placeholder="Write your reflection for this check-in..."
                        aria-label="Edit reflection journal note"
                        className="w-full min-h-[64px] p-3 bg-[#F5FBFF] border border-[#D6F0FF] rounded-xl text-xs text-[#17324D]"
                      />
                      <div className="flex items-center justify-between">
                        <span className="typo-label font-stats">
                          {editingNoteText.length}/280
                        </span>
                        <button
                          type="submit"
                          disabled={savingExistingNote}
                          className="min-h-[48px] px-4 py-2 rounded-xl mtn-btn-primary cursor-pointer"
                        >
                          {savingExistingNote ? 'Saving...' : 'Save Note'}
                        </button>
                      </div>
                    </form>
                  ) : checkinForActiveDate.note ? (
                    <p className="text-[#17324D] leading-relaxed">
                      “{checkinForActiveDate.note}”
                    </p>
                  ) : (
                    <p className="text-[#58738A] italic">
                      No reflection note added for this date yet.
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setPendingAction(checkinForActiveDate.result)
                    }
                    className="min-h-[48px] px-4 py-2 rounded-xl mtn-btn-surface cursor-pointer"
                  >
                    Test Duplicate Check-in Protection
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowCorrectionForm((prev) => !prev)}
                    className="min-h-[48px] px-4 py-2 text-xs font-semibold text-[#287FC0] hover:text-[#17324D] bg-[#FFFFFF] border border-[#D6F0FF] rounded-xl transition-colors cursor-pointer"
                  >
                    {showCorrectionForm
                      ? 'Close Correction Form'
                      : 'Correct Entry (Audited)'}
                  </button>
                </div>

                {showCorrectionForm && (
                  <form
                    onSubmit={handleCorrectCheckin}
                    className="pt-4 border-t border-[#D6F0FF] space-y-4"
                  >
                    <div className="text-xs text-[#405D75]">
                      Switch{' '}
                      <span className="font-semibold text-[#17324D]">
                        {activeDate}
                      </span>{' '}
                      from{' '}
                      <strong className="text-[#17324D]">
                        {checkinForActiveDate.result}
                      </strong>{' '}
                      to{' '}
                      <strong className="text-[#287FC0]">
                        {checkinForActiveDate.result === 'success'
                          ? 'relapse (+1 unit)'
                          : 'success (-1 unit)'}
                      </strong>{' '}
                      and record an audit entry:
                    </div>
                    <input
                      type="text"
                      required
                      minLength={3}
                      value={correctionReason}
                      onChange={(e) => setCorrectionReason(e.target.value)}
                      placeholder="Reason for correction (recorded in audit log)..."
                      className="w-full min-h-[48px] px-4 py-2 bg-[#FFFFFF] border border-[#D6F0FF] rounded-xl text-xs text-[#17324D]"
                    />
                    <button
                      type="submit"
                      disabled={submittingCorrection}
                      className="min-h-[48px] px-4 py-2 rounded-xl mtn-btn-primary cursor-pointer"
                    >
                      {submittingCorrection
                        ? 'Applying Audited Correction...'
                        : 'Confirm Audited Correction'}
                    </button>
                  </form>
                )}
              </div>
            ) : (
              <div className="space-y-4">
                {/* Daily Reflection Journal Input */}
                <div className="p-4 rounded-2xl bg-[#F5FBFF] border border-[#D6F0FF] space-y-2">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="checkin-note-input"
                      className="text-xs font-heading font-semibold text-[#17324D]"
                    >
                      Daily Journal Reflection Note (Optional)
                    </label>
                    <span className="typo-label font-stats">
                      {checkinNote.length}/280
                    </span>
                  </div>
                  <textarea
                    id="checkin-note-input"
                    rows={2}
                    maxLength={280}
                    value={checkinNote}
                    onChange={(e) => setCheckinNote(e.target.value)}
                    placeholder="What helped you stay grounded today, or what did you notice?"
                    data-testid="daily-journal-note-input"
                    className="w-full min-h-[64px] p-3 bg-[#FFFFFF] border border-[#D6F0FF] rounded-xl text-xs text-[#17324D] placeholder-[#58738A] focus:outline-none focus:border-[#287FC0]"
                  />
                  <div className="flex flex-wrap items-center gap-2">
                    {JOURNAL_PROMPTS.map((promptText, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setCheckinNote(promptText)}
                        className="min-h-[40px] text-xs text-[#287FC0] hover:text-[#17324D] bg-[#FFFFFF] hover:bg-[#EAF7FF] border border-[#D6F0FF] px-3 py-1.5 rounded-xl transition-colors cursor-pointer text-left truncate max-w-full"
                      >
                        + “{promptText.slice(0, 42)}…”
                      </button>
                    ))}
                  </div>
                </div>

                {/* Two Daily Check-in Action Cards: SUCCESS & RELAPSE */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <button
                    type="button"
                    onClick={() => {
                      setPendingAction('success');
                      setCheckinFeedback(null);
                    }}
                    className={`min-h-[96px] p-4 rounded-2xl border text-left transition-all cursor-pointer space-y-2 ${
                      pendingAction === 'success'
                        ? 'bg-[#EAF7FF] border-[#287FC0] ring-2 ring-[#78C6FF] shadow-sm'
                        : 'bg-[#F5FBFF] border-[#D6F0FF] hover:bg-[#EAF7FF] hover:border-[#78C6FF]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="typo-label text-[#167A70] font-semibold">
                        -1 Mountain Unit
                      </span>
                      <span className="text-xs font-semibold text-[#167A70]">
                        ✓ Success
                      </span>
                    </div>
                    <div className="typo-card-heading">I stayed on track</div>
                    <div className="typo-label">
                      I met my goal · Carves 1 unit off the peak
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setPendingAction('relapse');
                      setCheckinFeedback(null);
                    }}
                    className={`min-h-[96px] p-4 rounded-2xl border text-left transition-all cursor-pointer space-y-2 ${
                      pendingAction === 'relapse'
                        ? 'bg-[#EAF7FF] border-[#58738A] ring-2 ring-[#9DD7FF] shadow-sm'
                        : 'bg-[#F5FBFF] border-[#D6F0FF] hover:bg-[#EAF7FF] hover:border-[#9DD7FF]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="typo-label text-[#58738A] font-semibold">
                        +1 Mountain Unit
                      </span>
                      <span className="text-xs font-semibold text-[#58738A]">
                        + Setback
                      </span>
                    </div>
                    <div className="typo-card-heading">I had a setback</div>
                    <div className="typo-label">
                      Supportive log · Preserves all past successes
                    </div>
                  </button>
                </div>
              </div>
            )}

            {/* Explicit Confirmation Step Before Applying Check-in */}
            {pendingAction && (
              <div
                role="region"
                aria-label="Confirm Daily Check-in"
                className="p-4 rounded-2xl bg-[#EAF7FF] border border-[#78C6FF] space-y-4 transition-all"
              >
                <div className="text-sm font-heading font-semibold text-[#17324D]">
                  Confirm Check-in for {activeDate}:
                </div>
                <p className="text-xs text-[#405D75] leading-relaxed">
                  {pendingAction === 'success' ? (
                    <>
                      Confirming{' '}
                      <strong className="text-[#17324D]">
                        “I stayed on track”
                      </strong>{' '}
                      will remove{' '}
                      <strong className="text-[#167A70]">1 unit</strong> (from{' '}
                      {challenge.remainingUnits} to{' '}
                      {Math.max(0, challenge.remainingUnits - 1)} units) and
                      increase your successful days to{' '}
                      {challenge.successfulDays + 1}.
                    </>
                  ) : (
                    <>
                      Confirming{' '}
                      <strong className="text-[#17324D]">
                        “I had a setback”
                      </strong>{' '}
                      will add{' '}
                      <strong className="text-[#17324D]">1 unit</strong> (from{' '}
                      {challenge.remainingUnits} to{' '}
                      {challenge.remainingUnits + 1} units). Your{' '}
                      {challenge.successfulDays} historical successful day(s)
                      remain permanently preserved.
                    </>
                  )}
                </p>
                {checkinNote.trim() && (
                  <div className="text-xs text-[#17324D] bg-[#FFFFFF] border border-[#D6F0FF] rounded-xl p-2">
                    Journal Reflection: “{checkinNote.trim()}”
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setPendingAction(null)}
                    className="min-h-[48px] px-4 py-2 text-xs font-semibold text-[#17324D] bg-[#FFFFFF] hover:bg-[#BCE7FF] border border-[#D6F0FF] rounded-xl cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={submittingCheckin}
                    onClick={handleConfirmCheckin}
                    data-testid="confirm-checkin-button"
                    className="min-h-[48px] px-4 py-2 rounded-xl mtn-btn-primary cursor-pointer"
                  >
                    {submittingCheckin
                      ? 'Saving to Database...'
                      : pendingAction === 'success'
                        ? 'Confirm Goal Met (-1 Unit)'
                        : 'Confirm Setback (+1 Unit)'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* 4. Mountain Progress Statistics Group
            - Mobile (4-col): order-3 compact 2x2 group below check-in
            - Tablet (8-col) & Desktop (12-col): order-1 top statistics row (4 across) */}
        <section
          aria-label="Mountain Progress Summary"
          className="mtn-col-full order-3 min-[680px]:order-1 grid grid-cols-2 min-[680px]:grid-cols-4 gap-4"
        >
          <div className="mtn-card p-4 sm:p-6 space-y-2">
            <div className="typo-label">Remaining Mountain Units</div>
            <div data-testid="remaining-units-value" className="typo-stat">
              {challenge.remainingUnits}
              <span className="text-sm font-medium text-[#58738A] ml-1">
                / {challenge.initialUnits}u
              </span>
            </div>
            <div className="typo-label">
              {challenge.remainingUnits === 0
                ? 'Peak carved into valley'
                : 'Each success removes 1 unit'}
            </div>
          </div>

          <div className="mtn-card p-4 sm:p-6 space-y-2">
            <div className="typo-label">Net Mountain Progress</div>
            <div
              data-testid="progress-percent-value"
              className="typo-stat text-[#287FC0]"
            >
              {progress.netProgressPercent}%
            </div>
            <div
              className="w-full h-2.5 bg-[#EAF7FF] border border-[#D6F0FF] rounded-full overflow-hidden"
              role="progressbar"
              aria-valuenow={progress.netProgressPercent}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Net mountain progress percentage"
            >
              <div
                className="h-full bg-[#78C6FF] transition-all duration-300"
                style={{ width: `${progress.netProgressPercent}%` }}
              />
            </div>
            {progress.isAboveInitial && (
              <p className="typo-label text-[#58738A]">
                +{progress.extraUnitsAboveInitial} extra unit(s) added after
                setbacks. Progress clamps at 0% while you climb back down.
              </p>
            )}
          </div>

          <div className="mtn-card p-4 sm:p-6 space-y-2">
            <div className="typo-label">Successful Days</div>
            <div
              data-testid="successful-days-value"
              className="typo-stat text-[#167A70]"
            >
              {challenge.successfulDays}
            </div>
            <div className="typo-label">Never erased after a setback</div>
          </div>

          <div className="mtn-card p-4 sm:p-6 space-y-2">
            <div className="typo-label">Relapse Count</div>
            <div
              data-testid="relapse-count-value"
              className="typo-stat text-[#17324D]"
            >
              {challenge.relapseCount}
            </div>
            <div className="typo-label">
              {analytics.missedDaysCount} unlogged day(s) (0 unit penalty)
            </div>
          </div>
        </section>

        {/* 5a. Every-11-Units Carved Milestone Reward Badges (Full Grid Span) */}
        <div className="mtn-col-full order-4">
          {(() => {
            const carvedSummary = evaluateCarvedUnitMilestones({
              remainingUnits: challenge.remainingUnits,
              initialUnits: challenge.initialUnits,
              unlockedRecords: achievements,
            });
            return (
              <ExpandableSection
                title="Mountain Carving Reward Badges (Every 11 Units)"
                subtitle="Unlock a permanent alpine reward badge every 11 units carved down (11 · 22 · 33 · 44 · 55 · 66 units)."
                badgeText={`${carvedSummary.unlockedCount} / ${carvedSummary.totalCount} Unlocked`}
                testId="carved-reward-badges-section"
                ariaLabel="11-Unit Carved Milestone Reward Badges"
                defaultOpenMobile={true}
              >
                <CarvedMilestoneBadges
                  remainingUnits={challenge.remainingUnits}
                  initialUnits={challenge.initialUnits}
                  achievements={achievements}
                  newlyUnlockedTypes={newlyUnlockedBadges}
                />
              </ExpandableSection>
            );
          })()}
        </div>

        {/* 5b. Secondary Information Sections */}
        <div className="mtn-col-half order-5">
          <ExpandableSection
            title="Recent Journey & Journal Log"
            subtitle="Persisted previous days streak history and reflection entries"
            badgeText={`${checkins.length} logged`}
            testId="previous-streak-history-section"
            defaultOpenMobile={true}
          >
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  disabled={submittingCheckin}
                  onClick={handleSeedPreviousStreak}
                  data-testid="seed-previous-streak-btn"
                  className="min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-heading font-semibold text-[#17324D] bg-[#EAF7FF] hover:bg-[#BCE7FF] border border-[#78C6FF] transition-colors cursor-pointer"
                >
                  + Save Previous 3-Day Streak
                </button>
                <Link
                  to={`/history/${challenge.id}`}
                  className="text-xs font-semibold text-[#287FC0] hover:text-[#17324D] underline underline-offset-4"
                >
                  Open Full Calendar & Journal View →
                </Link>
              </div>
              <div className="space-y-2" data-testid="saved-previous-days-list">
                {windowDates.map((dStr) => {
                  const item = checkins.find((c) => c.localDate === dStr);
                  return (
                    <div
                      key={dStr}
                      data-testid={`saved-history-day-${dStr}`}
                      className="p-3 rounded-xl bg-[#F5FBFF] border border-[#D6F0FF] text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-stats font-semibold text-[#17324D]">
                          {dStr === todayLocalDate
                            ? `Today (${dStr})`
                            : dStr}
                        </span>
                        {item ? (
                          <span
                            className={`font-heading font-semibold ${
                              item.result === 'success'
                                ? 'text-[#167A70]'
                                : 'text-[#58738A]'
                            }`}
                          >
                            {item.result === 'success'
                              ? 'I stayed on track (-1u)'
                              : 'Setback (+1u)'}
                          </span>
                        ) : (
                          <span className="text-[#58738A]">
                            No check-in (0 change)
                          </span>
                        )}
                      </div>
                      {item?.note && (
                        <div className="text-xs text-[#405D75] italic truncate">
                          Journal: “{item.note}”
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </ExpandableSection>
        </div>

        <div className="mtn-col-half order-6">
          <ExpandableSection
            title="Cumulative Effort Milestones"
            subtitle="Milestones measure cumulative successful check-ins (7, 14, 30, 45, 66 days) and are never revoked after a setback."
            badgeText={`${ACHIEVEMENT_MILESTONES.filter(
              (m) =>
                achievements.some((a) => a.achievementType === m.type) ||
                (m.requiredSuccessfulDays !== undefined &&
                  challenge.successfulDays >= m.requiredSuccessfulDays) ||
                (m.requiresCompletion && challenge.remainingUnits === 0),
            ).length} / ${ACHIEVEMENT_MILESTONES.length} Unlocked`}
            ariaLabel="Challenge Milestones"
            defaultOpenMobile={false}
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {ACHIEVEMENT_MILESTONES.map((m) => {
                const unlocked = achievements.find(
                  (a) => a.achievementType === m.type,
                );
                const isReached =
                  Boolean(unlocked) ||
                  (m.requiredSuccessfulDays !== undefined &&
                    challenge.successfulDays >= m.requiredSuccessfulDays) ||
                  (m.requiresCompletion && challenge.remainingUnits === 0);

                return (
                  <div
                    key={m.type}
                    className={`p-4 rounded-2xl border space-y-2 ${
                      isReached
                        ? 'bg-[#EAF7FF] border-[#78C6FF]'
                        : 'bg-[#F5FBFF] border-[#D6F0FF]'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs font-heading font-semibold">
                      <span
                        className={
                          isReached ? 'text-[#167A70]' : 'text-[#829BAD]'
                        }
                      >
                        {isReached ? 'Unlocked' : 'Locked'}
                      </span>
                      {m.requiredSuccessfulDays && (
                        <span className="text-[#58738A] font-stats">
                          {Math.min(
                            challenge.successfulDays,
                            m.requiredSuccessfulDays,
                          )}{' '}
                          / {m.requiredSuccessfulDays} days
                        </span>
                      )}
                    </div>
                    <div className="typo-card-heading">{m.title}</div>
                    <p className="typo-label text-[#405D75]">
                      {m.measurementRule}
                    </p>
                  </div>
                );
              })}
            </div>
          </ExpandableSection>
        </div>

        {/* 6. Daily Check-in Reminder & Browser Push Notification Panel */}
        <div className="mtn-col-full order-7">
          <NotificationSettingsPanel compact />
        </div>
      </div>
    </ResponsivePageShell>
  );
};

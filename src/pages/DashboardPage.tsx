import React, { Suspense, useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { TopNav } from '../components/layout/TopNav.tsx';
import { SiteFooter } from '../components/layout/SiteFooter.tsx';
import { NotificationSettingsPanel } from '../components/notifications/NotificationSettingsPanel.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import {
  calculateProgressMetrics,
  ACHIEVEMENT_MILESTONES,
} from '../engine/progress-engine.ts';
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
      timezone: detail?.challenge.timezone || profile?.timezone || 'Asia/Kolkata',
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
  }, [apiFetch, enterDemoSandbox, profileId, requestedChallengeId, searchParams]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleConfirmCheckin = async () => {
    if (!detail || !pendingAction) return;
    setSubmittingCheckin(true);
    setCheckinFeedback(null);

    const targetDate = selectedDate || detail.todayLocalDate;

    try {
      const updated = await apiFetch<
        ChallengeDetailResponse & { latestCheckin: DailyCheckinRecord }
      >(`/api/challenges/${detail.challenge.id}/checkins`, {
        method: 'POST',
        body: JSON.stringify({
          result: pendingAction,
          localDate: targetDate,
          note: checkinNote,
        }),
      });

      // Update state ONLY after server/database confirms transaction
      setDetail(updated);
      const actionVerb =
        pendingAction === 'success'
          ? `Goal met (-1 unit) · Mountain carved to ${updated.challenge.remainingUnits} units`
          : `Setback logged (+1 unit) · Mountain adjusted to ${updated.challenge.remainingUnits} units (history preserved)`;

      setLast3dBanner(actionVerb);
      setCheckinFeedback({
        type: 'success',
        message: `Confirmed for ${targetDate}: ${actionVerb}.`,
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

  if (loading) {
    return (
      <div className="min-h-screen bg-[#090E16] text-slate-100 flex flex-col">
        <TopNav />
        <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-12">
          <div className="animate-pulse space-y-6">
            <div className="h-8 w-64 bg-slate-800 rounded" />
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              <div className="lg:col-span-8 h-[460px] bg-slate-900 rounded-xl border border-slate-800" />
              <div className="lg:col-span-4 h-[460px] bg-slate-900 rounded-xl border border-slate-800" />
            </div>
          </div>
        </main>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-[#090E16] text-slate-100 flex flex-col">
        <TopNav />
        <main className="flex-1 max-w-3xl w-full mx-auto px-6 py-16">
          <div
            role="alert"
            className="bg-[#0E1622] border border-red-800/80 rounded-xl p-8"
          >
            <h1 className="text-xl font-bold text-white">
              Unable to Load Mountain Dashboard
            </h1>
            <p className="text-sm text-slate-300 mt-2">{error}</p>
            <button
              type="button"
              onClick={loadDashboard}
              className="mt-5 px-4 py-2 text-xs font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-lg transition-colors cursor-pointer"
            >
              Retry Connection
            </button>
          </div>
        </main>
      </div>
    );
  }

  if (!detail) {
    return (
      <div className="min-h-screen bg-[#090E16] text-slate-100 flex flex-col">
        <TopNav />
        <main className="flex-1 max-w-3xl w-full mx-auto px-6 py-16 flex items-center justify-center">
          <div className="bg-[#0E1622] border border-slate-800 rounded-xl p-8 text-center">
            <div className="text-xs font-mono text-emerald-400">
              Base Camp · No Active Mountain
            </div>
            <h1 className="text-2xl font-bold text-white mt-2">
              Begin Your First 66-Unit Mountain
            </h1>
            <p className="text-sm text-slate-300 mt-2 max-w-md mx-auto leading-relaxed">
              Define a personal habit goal and clear daily success criteria to
              generate your procedural 3D mountain.
            </p>
            <button
              type="button"
              onClick={() => navigate('/onboarding')}
              className="mt-6 px-5 py-3 text-sm font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-lg transition-colors cursor-pointer"
            >
              Create 66-Unit Challenge
            </button>
          </div>
        </main>
      </div>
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
    <div className="min-h-screen bg-[#090E16] text-slate-100 flex flex-col">
      <TopNav activeChallengeId={challenge.id} />

      <main id="main-content" className="flex-1 max-w-7xl w-full mx-auto px-6 py-8 space-y-8">
        {/* Scheduled Local-Time Reminder Notification Banner */}
        {activeReminderBanner && (
          <div
            role="status"
            data-testid="active-scheduled-reminder-banner"
            className="bg-emerald-950/60 border border-emerald-700/80 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4"
          >
            <div>
              <div className="text-xs font-mono text-emerald-300">
                {activeReminderBanner.title} · Scheduled for{' '}
                {profile?.reminderTime} ({challenge.timezone})
              </div>
              <p className="text-sm text-slate-100 mt-0.5">
                {activeReminderBanner.body}
              </p>
            </div>
            <button
              type="button"
              onClick={dismissReminderBanner}
              className="px-3 py-1.5 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-lg cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Top Challenge Header & Progress Bar */}
        <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-6 border-b border-slate-800/80">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 font-mono tabular-nums">
              <span>Day {challengeDayNum} of Journey</span>
              <span aria-hidden="true">·</span>
              <span>Timezone {challenge.timezone}</span>
              <span aria-hidden="true">·</span>
              <span>Local Date {todayLocalDate}</span>
              <span aria-hidden="true">·</span>
              <span
                className={
                  challenge.status === 'completed'
                    ? 'text-emerald-400 font-semibold'
                    : 'text-slate-300'
                }
              >
                Status: {challenge.status.toUpperCase()}
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-bold text-white mt-1.5">
              {challenge.habit?.name || 'Active Mountain Challenge'}
            </h1>
            {challenge.habit?.successCriteria && (
              <p className="text-sm text-slate-300 mt-1">
                <span className="text-slate-400">Daily Success Criteria:</span>{' '}
                {challenge.habit.successCriteria}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {isDemoMode && (
              <button
                type="button"
                onClick={handleResetDemo}
                className="px-3.5 py-2 text-xs font-medium text-slate-300 hover:text-white bg-slate-800/90 hover:bg-slate-700 border border-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Reset Demo to 66 Units
              </button>
            )}
            <Link
              to={`/history/${challenge.id}`}
              className="px-3.5 py-2 text-xs font-medium text-slate-200 bg-[#0E1622] hover:bg-slate-800 border border-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Calendar & Journal History
            </Link>
            <Link
              to={`/analytics/${challenge.id}`}
              className="px-3.5 py-2 text-xs font-medium text-slate-200 bg-[#0E1622] hover:bg-slate-800 border border-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              View Analytics
            </Link>
          </div>
        </section>

        {/* 4-Column Core Mountain Metrics Strip */}
        <section
          aria-label="Mountain Progress Summary"
          className="grid grid-cols-2 lg:grid-cols-4 gap-4"
        >
          <div className="bg-[#0D1520] border border-slate-800 rounded-xl p-5">
            <div className="text-xs text-slate-400">
              Remaining Mountain Units
            </div>
            <div
              data-testid="remaining-units-value"
              className="text-3xl font-bold text-white font-mono tabular-nums mt-1"
            >
              {challenge.remainingUnits}
              <span className="text-sm font-normal text-slate-400 ml-1.5">
                / {challenge.initialUnits}u
              </span>
            </div>
            <div className="text-xs text-slate-400 mt-1">
              {challenge.remainingUnits === 0
                ? 'Peak carved into valley'
                : 'Each success removes 1 unit'}
            </div>
          </div>

          <div className="bg-[#0D1520] border border-slate-800 rounded-xl p-5">
            <div className="text-xs text-slate-400">Net Mountain Progress</div>
            <div
              data-testid="progress-percent-value"
              className="text-3xl font-bold text-emerald-400 font-mono tabular-nums mt-1"
            >
              {progress.netProgressPercent}%
            </div>
            <div
              className="w-full h-2 bg-slate-800 rounded-full overflow-hidden mt-2"
              role="progressbar"
              aria-valuenow={progress.netProgressPercent}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Net mountain progress percentage"
            >
              <div
                className="h-full bg-emerald-400 transition-all duration-300"
                style={{ width: `${progress.netProgressPercent}%` }}
              />
            </div>
            {progress.isAboveInitial && (
              <p className="text-xs text-amber-300 mt-1.5">
                +{progress.extraUnitsAboveInitial} extra unit(s) added after
                setbacks. Progress clamps at 0% while you climb back down.
              </p>
            )}
          </div>

          <div className="bg-[#0D1520] border border-slate-800 rounded-xl p-5">
            <div className="text-xs text-slate-400">
              Cumulative Successful Days
            </div>
            <div
              data-testid="successful-days-value"
              className="text-3xl font-bold text-white font-mono tabular-nums mt-1"
            >
              {challenge.successfulDays}
            </div>
            <div className="text-xs text-slate-400 mt-1">
              Never erased after a setback
            </div>
          </div>

          <div className="bg-[#0D1520] border border-slate-800 rounded-xl p-5">
            <div className="text-xs text-slate-400">Reported Setbacks</div>
            <div
              data-testid="relapse-count-value"
              className="text-3xl font-bold text-amber-400 font-mono tabular-nums mt-1"
            >
              {challenge.relapseCount}
            </div>
            <div className="text-xs text-slate-400 mt-1">
              {analytics.missedDaysCount} unlogged day(s) (0 unit penalty)
            </div>
          </div>
        </section>

        {/* Main Workspace Split: 3D Procedural Mountain Hero (Left 7 cols) + Check-in & Journal Controls (Right 5 cols) */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* 3D Mountain Canvas Area */}
          <div className="lg:col-span-7 min-h-[480px] flex flex-col">
            <Suspense
              fallback={
                <div className="w-full h-full min-h-[480px] bg-[#0B121B] border border-slate-800 rounded-xl flex items-center justify-center text-sm text-slate-400">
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

          {/* Daily Check-in & Reflection Journal Panel */}
          <div className="lg:col-span-5 bg-[#0D1520] border border-slate-800 rounded-xl p-6 flex flex-col justify-between space-y-6">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-mono text-emerald-400">
                  Daily Check-in & Reflection Journal
                </span>
                <span className="text-xs font-mono text-slate-400 tabular-nums">
                  1 Final Check-in / Day
                </span>
              </div>

              <h2 className="text-xl font-bold text-white mt-1">
                Record Your Daily Step & Reflection
              </h2>

              {/* Local Calendar Date Selector */}
              <div className="mt-4">
                <span className="block text-xs font-medium text-slate-300">
                  Check-in Date ({challenge.timezone})
                </span>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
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
                        className={`px-2.5 py-1.5 text-xs font-mono rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          isSelected
                            ? 'bg-slate-100 text-slate-950 border-white font-semibold'
                            : 'bg-[#090E16] text-slate-300 border-slate-800 hover:border-slate-700'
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
                  className={`mt-4 p-3.5 rounded-lg border text-xs leading-relaxed ${
                    checkinFeedback.type === 'success'
                      ? 'bg-emerald-950/60 border-emerald-700/80 text-emerald-200'
                      : checkinFeedback.type === 'conflict'
                        ? 'bg-amber-950/60 border-amber-700/80 text-amber-200'
                        : 'bg-red-950/60 border-red-800/80 text-red-200'
                  }`}
                >
                  {checkinFeedback.message}
                </div>
              )}

              {/* Check-in State for Active Date */}
              {challenge.status === 'completed' ? (
                <div className="mt-5 p-4 bg-emerald-950/40 border border-emerald-800/70 rounded-xl space-y-2">
                  <div className="text-xs font-mono text-emerald-400">
                    Challenge Completed · 0 Units Remaining
                  </div>
                  <p className="text-sm text-slate-200 leading-relaxed">
                    You carved all 66 units of this mountain down to a peaceful
                    alpine valley. Completed challenges are locked from ordinary
                    daily check-ins.
                  </p>
                </div>
              ) : checkinForActiveDate ? (
                <div
                  data-testid="today-checkin-complete-card"
                  className="mt-5 p-4 bg-[#090E16] border border-slate-800 rounded-xl space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-mono text-slate-400">
                      Confirmed Record for {activeDate}
                    </span>
                    <span
                      className={`text-xs font-mono font-semibold ${
                        checkinForActiveDate.result === 'success'
                          ? 'text-emerald-400'
                          : 'text-amber-400'
                      }`}
                    >
                      {checkinForActiveDate.result === 'success'
                        ? 'Goal Met (-1 Unit)'
                        : 'Setback Logged (+1 Unit)'}
                    </span>
                  </div>

                  {/* Display stored journal reflection note */}
                  <div
                    data-testid="saved-journal-note-display"
                    className="p-3 rounded-lg bg-[#0D1520] border border-slate-800/90 text-xs"
                  >
                    <div className="flex items-center justify-between text-slate-400 mb-1">
                      <span className="font-mono">Daily Reflection Journal</span>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingNoteText(checkinForActiveDate.note || '');
                          setIsEditingExistingNote((prev) => !prev);
                        }}
                        className="text-emerald-400 hover:text-emerald-300 underline underline-offset-4 cursor-pointer"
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
                        className="space-y-2 mt-2"
                      >
                        <textarea
                          rows={2}
                          maxLength={280}
                          value={editingNoteText}
                          onChange={(e) => setEditingNoteText(e.target.value)}
                          placeholder="Write your reflection for this check-in..."
                          aria-label="Edit reflection journal note"
                          className="w-full px-3 py-2 bg-[#090E16] border border-slate-700 rounded-lg text-xs text-white"
                        />
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-mono text-slate-500">
                            {editingNoteText.length}/280
                          </span>
                          <button
                            type="submit"
                            disabled={savingExistingNote}
                            className="px-3 py-1.5 text-xs font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-lg cursor-pointer"
                          >
                            {savingExistingNote ? 'Saving...' : 'Save Note'}
                          </button>
                        </div>
                      </form>
                    ) : checkinForActiveDate.note ? (
                      <p className="text-slate-100 leading-relaxed">
                        “{checkinForActiveDate.note}”
                      </p>
                    ) : (
                      <p className="text-slate-500 italic">
                        No reflection note added for this date yet.
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() =>
                        setPendingAction(checkinForActiveDate.result)
                      }
                      className="px-3 py-1.5 text-xs font-medium text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors cursor-pointer"
                    >
                      Test Duplicate Check-in Protection
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowCorrectionForm((prev) => !prev)}
                      className="px-3 py-1.5 text-xs font-medium text-emerald-400 hover:text-emerald-300 bg-slate-900 border border-slate-700 rounded-lg transition-colors cursor-pointer"
                    >
                      {showCorrectionForm
                        ? 'Close Correction Form'
                        : 'Correct Entry (Audited)'}
                    </button>
                  </div>

                  {showCorrectionForm && (
                    <form
                      onSubmit={handleCorrectCheckin}
                      className="mt-3 pt-3 border-t border-slate-800 space-y-3"
                    >
                      <div className="text-xs text-slate-300">
                        Switch{' '}
                        <span className="font-mono text-white">
                          {activeDate}
                        </span>{' '}
                        from{' '}
                        <strong className="text-white">
                          {checkinForActiveDate.result}
                        </strong>{' '}
                        to{' '}
                        <strong className="text-emerald-400">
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
                        className="w-full px-3 py-2 bg-[#0D1520] border border-slate-700 rounded-lg text-xs text-white"
                      />
                      <button
                        type="submit"
                        disabled={submittingCorrection}
                        className="px-3.5 py-2 text-xs font-semibold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-lg transition-colors cursor-pointer"
                      >
                        {submittingCorrection
                          ? 'Applying Audited Correction...'
                          : 'Confirm Audited Correction'}
                      </button>
                    </form>
                  )}
                </div>
              ) : (
                <div className="mt-5 space-y-4">
                  {/* Daily Reflection Journal Input (Always available before or during check-in) */}
                  <div className="p-3.5 rounded-xl bg-[#090E16] border border-slate-800/90 space-y-2">
                    <div className="flex items-center justify-between">
                      <label
                        htmlFor="checkin-note-input"
                        className="text-xs font-semibold text-slate-200"
                      >
                        Daily Journal Reflection Note (Optional)
                      </label>
                      <span className="text-[11px] font-mono text-slate-500 tabular-nums">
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
                      className="w-full px-3 py-2 bg-[#0D1520] border border-slate-700 rounded-lg text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-400"
                    />
                    <div className="flex flex-wrap items-center gap-1.5">
                      {JOURNAL_PROMPTS.map((promptText, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setCheckinNote(promptText)}
                          className="text-[11px] text-slate-400 hover:text-emerald-300 bg-[#0D1520] hover:bg-slate-800 border border-slate-800 px-2 py-1 rounded transition-colors cursor-pointer text-left truncate max-w-full"
                        >
                          + “{promptText.slice(0, 42)}…”
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setPendingAction('success');
                        setCheckinFeedback(null);
                      }}
                      className={`p-4 rounded-xl border text-left transition-colors cursor-pointer ${
                        pendingAction === 'success'
                          ? 'bg-emerald-950/70 border-emerald-400 text-white'
                          : 'bg-[#090E16] border-slate-800 hover:border-emerald-600/70 text-slate-100'
                      }`}
                    >
                      <div className="text-xs font-mono text-emerald-400">
                        -1 Mountain Unit
                      </div>
                      <div className="text-sm font-semibold mt-1">
                        I met my goal
                      </div>
                      <div className="text-xs text-slate-400 mt-1">
                        Carves 1 unit off the peak
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setPendingAction('relapse');
                        setCheckinFeedback(null);
                      }}
                      className={`p-4 rounded-xl border text-left transition-colors cursor-pointer ${
                        pendingAction === 'relapse'
                          ? 'bg-amber-950/70 border-amber-400 text-white'
                          : 'bg-[#090E16] border-slate-800 hover:border-amber-600/70 text-slate-100'
                      }`}
                    >
                      <div className="text-xs font-mono text-amber-400">
                        +1 Mountain Unit
                      </div>
                      <div className="text-sm font-semibold mt-1">
                        I had a setback
                      </div>
                      <div className="text-xs text-slate-400 mt-1">
                        Preserves all past successes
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
                  className="mt-4 p-4 rounded-xl bg-[#090E16] border border-slate-700 space-y-3"
                >
                  <div className="text-xs font-semibold text-white">
                    Confirm Check-in for {activeDate}:
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {pendingAction === 'success' ? (
                      <>
                        Confirming <strong>“I met my goal”</strong> will remove{' '}
                        <strong className="text-emerald-400">1 unit</strong>{' '}
                        (from {challenge.remainingUnits} to{' '}
                        {Math.max(0, challenge.remainingUnits - 1)} units) and
                        increase your successful days to{' '}
                        {challenge.successfulDays + 1}.
                      </>
                    ) : (
                      <>
                        Confirming <strong>“I had a setback”</strong> will add{' '}
                        <strong className="text-amber-400">1 unit</strong> (from{' '}
                        {challenge.remainingUnits} to{' '}
                        {challenge.remainingUnits + 1} units). Your{' '}
                        {challenge.successfulDays} historical successful day(s)
                        will remain untouched.
                      </>
                    )}
                  </p>
                  {checkinNote.trim() && (
                    <div className="text-xs text-emerald-300 bg-[#0D1520] border border-slate-800 rounded p-2">
                      Journal Reflection: “{checkinNote.trim()}”
                    </div>
                  )}

                  <div className="flex items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setPendingAction(null)}
                      className="px-3 py-1.5 text-xs font-medium text-slate-300 hover:text-white bg-slate-800 rounded-lg cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={submittingCheckin}
                      onClick={handleConfirmCheckin}
                      data-testid="confirm-checkin-button"
                      className={`px-4 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                        pendingAction === 'success'
                          ? 'bg-emerald-400 hover:bg-emerald-300 text-slate-950'
                          : 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                      }`}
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

            {/* Recent Journey Activity Summary with Journal Notes */}
            <div className="pt-4 border-t border-slate-800/80">
              <div className="flex items-center justify-between text-xs text-slate-400 mb-2.5">
                <span>Recent Journey & Journal Log</span>
                <Link
                  to={`/history/${challenge.id}`}
                  className="text-emerald-400 hover:text-emerald-300 underline underline-offset-4"
                >
                  Open Calendar & Journal View
                </Link>
              </div>

              <div className="space-y-1.5">
                {windowDates.map((dStr) => {
                  const item = checkins.find((c) => c.localDate === dStr);
                  return (
                    <div
                      key={dStr}
                      className="py-2 px-3 rounded bg-[#090E16] border border-slate-800/70 text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-slate-300 tabular-nums">
                          {dStr}
                        </span>
                        {item ? (
                          <span
                            className={`font-mono font-medium tabular-nums ${
                              item.result === 'success'
                                ? 'text-emerald-400'
                                : 'text-amber-400'
                            }`}
                          >
                            {item.result === 'success'
                              ? 'Goal Met (-1u)'
                              : 'Setback (+1u)'}
                          </span>
                        ) : (
                          <span className="font-mono text-slate-500">
                            No check-in (0 change)
                          </span>
                        )}
                      </div>
                      {item?.note && (
                        <div className="text-[11px] text-slate-300 mt-1 italic truncate">
                          Journal: “{item.note}”
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* Daily Check-in Reminder & Browser Push Notification Panel */}
        <NotificationSettingsPanel compact />

        {/* Non-Punitive Milestones Strip */}
        <section
          aria-label="Challenge Milestones"
          className="bg-[#0D1520] border border-slate-800 rounded-xl p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-lg font-bold text-white">
                Cumulative Effort Milestones
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Milestones measure cumulative successful check-ins (7, 14, 30,
                45, 66 days) and are never revoked after a setback.
              </p>
            </div>
            <div className="text-xs font-mono text-slate-300 tabular-nums">
              {achievements.length} / {ACHIEVEMENT_MILESTONES.length} Unlocked
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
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
                  className={`p-4 rounded-xl border ${
                    isReached
                      ? 'bg-emerald-950/30 border-emerald-700/70'
                      : 'bg-[#090E16] border-slate-800/80 opacity-75'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs font-mono">
                    <span
                      className={
                        isReached ? 'text-emerald-400' : 'text-slate-500'
                      }
                    >
                      {isReached ? 'UNLOCKED' : 'LOCKED'}
                    </span>
                    {m.requiredSuccessfulDays && (
                      <span className="text-slate-400 tabular-nums">
                        {Math.min(
                          challenge.successfulDays,
                          m.requiredSuccessfulDays,
                        )}{' '}
                        / {m.requiredSuccessfulDays} days
                      </span>
                    )}
                  </div>
                  <div className="text-sm font-semibold text-white mt-1">
                    {m.title}
                  </div>
                  <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                    {m.measurementRule}
                  </p>
                </div>
              );
            })}
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
};

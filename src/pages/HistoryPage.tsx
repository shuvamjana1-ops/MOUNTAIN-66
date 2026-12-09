import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { TopNav } from '../components/layout/TopNav.tsx';
import { SiteFooter } from '../components/layout/SiteFooter.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { compareLocalDates } from '../lib/dates/timezone.ts';
import {
  ChallengeRecord,
  CheckinCorrectionRecord,
  DailyCheckinRecord,
  DayCalendarStatus,
} from '../types/mountain.ts';

interface HistoryDetailResponse {
  challenge: ChallengeRecord;
  checkins: DailyCheckinRecord[];
  corrections: CheckinCorrectionRecord[];
  todayLocalDate: string;
}

export const HistoryPage: React.FC = () => {
  const { challengeId } = useParams<{ challengeId: string }>();
  const { apiFetch } = useAuth();

  const [data, setData] = useState<HistoryDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedMonth, setSelectedMonth] = useState<string>(''); // YYYY-MM
  const [calendarFilter, setCalendarFilter] = useState<'all' | 'journal_only'>(
    'all',
  );
  const [selectedDayDate, setSelectedDayDate] = useState<string | null>(null);
  const [journalDraft, setJournalDraft] = useState<string>('');
  const [savingJournal, setSavingJournal] = useState(false);
  const [journalFeedback, setJournalFeedback] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        let targetId = challengeId;
        if (!targetId) {
          const list = await apiFetch<{ challenges: ChallengeRecord[] }>(
            '/api/challenges',
          );
          targetId = list.challenges[0]?.id;
        }
        if (!targetId) {
          if (active) setData(null);
          return;
        }
        const detail = await apiFetch<HistoryDetailResponse>(
          `/api/challenges/${targetId}`,
        );
        if (active) {
          setData(detail);
          setSelectedMonth(detail.todayLocalDate.slice(0, 7));
          const latestWithCheckin =
            detail.checkins[detail.checkins.length - 1]?.localDate ||
            detail.todayLocalDate;
          setSelectedDayDate(latestWithCheckin);
          const match = detail.checkins.find(
            (c) => c.localDate === latestWithCheckin,
          );
          setJournalDraft(match?.note || '');
        }
      } catch (err: unknown) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : 'Failed to load journey history.',
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [apiFetch, challengeId]);

  const monthDays = useMemo(() => {
    if (!data || !selectedMonth) return [];
    const [yearStr, monthStr] = selectedMonth.split('-');
    const year = Number(yearStr);
    const month = Number(monthStr); // 1..12
    const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();

    const checkinMap = new Map<string, DailyCheckinRecord>();
    for (const c of data.checkins) {
      checkinMap.set(c.localDate, c);
    }

    const result: Array<{
      date: string;
      dayNumber: number;
      status: DayCalendarStatus;
      checkin?: DailyCheckinRecord;
    }> = [];

    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${yearStr}-${monthStr}-${String(d).padStart(2, '0')}`;
      const existing = checkinMap.get(dateStr);

      let status: DayCalendarStatus;
      if (existing) {
        status = existing.result;
      } else if (compareLocalDates(dateStr, data.todayLocalDate) > 0) {
        status = 'future';
      } else if (compareLocalDates(dateStr, data.challenge.startDate) < 0) {
        status = 'before_start';
      } else {
        status = 'missed';
      }

      result.push({
        date: dateStr,
        dayNumber: d,
        status,
        checkin: existing,
      });
    }
    return result;
  }, [data, selectedMonth]);

  const visibleDays = useMemo(() => {
    if (calendarFilter === 'journal_only') {
      return monthDays.filter((d) => Boolean(d.checkin?.note));
    }
    return monthDays;
  }, [monthDays, calendarFilter]);

  const selectedDayRecord = useMemo(() => {
    if (!data || !selectedDayDate) return null;
    return data.checkins.find((c) => c.localDate === selectedDayDate) || null;
  }, [data, selectedDayDate]);

  const handleSelectDay = (dateStr: string, checkin?: DailyCheckinRecord) => {
    setSelectedDayDate(dateStr);
    setJournalDraft(checkin?.note || '');
    setJournalFeedback(null);
  };

  const handleSaveJournalOnCalendar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data || !selectedDayRecord) return;
    setSavingJournal(true);
    setJournalFeedback(null);
    try {
      const updated = await apiFetch<HistoryDetailResponse>(
        `/api/challenges/${data.challenge.id}/checkins/${selectedDayRecord.id}/note`,
        {
          method: 'PATCH',
          body: JSON.stringify({ note: journalDraft }),
        },
      );
      setData(updated);
      setJournalFeedback(
        `Journal reflection saved for ${selectedDayRecord.localDate}.`,
      );
    } catch (err: unknown) {
      setJournalFeedback(
        err instanceof Error ? err.message : 'Failed to save journal note.',
      );
    } finally {
      setSavingJournal(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F5FBFF] text-[#405D75] flex flex-col">
        <TopNav activeChallengeId={challengeId} />
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 animate-pulse space-y-6">
          <div className="h-8 w-56 bg-[#D6F0FF] rounded-xl" />
          <div className="h-96 bg-[#EAF7FF] rounded-2xl border border-[#D6F0FF]" />
        </main>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen bg-[#F5FBFF] text-[#405D75] flex flex-col">
        <TopNav activeChallengeId={challengeId} />
        <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-6">
          <div className="mtn-card p-6 space-y-4">
            <h1 className="typo-section-heading">
              {error || 'No Challenge History Found'}
            </h1>
            <Link
              to="/dashboard"
              className="min-h-[48px] inline-flex items-center px-4 py-2 rounded-xl mtn-btn-primary"
            >
              Return to Dashboard
            </Link>
          </div>
        </main>
      </div>
    );
  }

  const { challenge, checkins, corrections } = data;
  const journalEntriesCount = checkins.filter((c) => Boolean(c.note)).length;

  return (
    <div className="min-h-screen bg-[#F5FBFF] text-[#405D75] flex flex-col">
      <TopNav activeChallengeId={challenge.id} />

      <main
        id="main-content"
        className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6"
      >
        <div className="flex flex-wrap items-end justify-between gap-4 pb-6 border-b border-[#D6F0FF]">
          <div className="space-y-2">
            <div className="typo-label text-[#287FC0]">
              Journey Calendar & Daily Reflection Journal · {challenge.timezone}
            </div>
            <h1 className="typo-page-heading">
              {challenge.habit?.name} — Journey History
            </h1>
            <p className="typo-body">
              Every historical success and daily reflection note is preserved.
              Missed days are shown as “No check-in” and never count as an
              automatic relapse.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              className="flex items-center gap-2 p-2 bg-[#EAF7FF] border border-[#D6F0FF] rounded-xl"
              role="group"
              aria-label="Filter Calendar Days"
            >
              <button
                type="button"
                onClick={() => setCalendarFilter('all')}
                className={`min-h-[40px] px-3 py-1.5 text-xs font-heading font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  calendarFilter === 'all'
                    ? 'bg-[#287FC0] text-[#FFFFFF] shadow-xs'
                    : 'text-[#405D75] hover:bg-[#BCE7FF] hover:text-[#17324D]'
                }`}
              >
                All Days
              </button>
              <button
                type="button"
                onClick={() => setCalendarFilter('journal_only')}
                className={`min-h-[40px] px-3 py-1.5 text-xs font-heading font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  calendarFilter === 'journal_only'
                    ? 'bg-[#287FC0] text-[#FFFFFF] shadow-xs'
                    : 'text-[#405D75] hover:bg-[#BCE7FF] hover:text-[#17324D]'
                }`}
              >
                With Journal Notes ({journalEntriesCount})
              </button>
            </div>

            <label className="flex items-center gap-2 text-xs font-medium text-[#17324D]">
              <span>Month:</span>
              <input
                type="month"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="min-h-[48px] px-3 py-2 bg-[#FFFFFF] border border-[#D6F0FF] rounded-xl text-xs text-[#17324D] font-stats"
              />
            </label>
            <Link
              to={`/dashboard?challengeId=${challenge.id}`}
              className="min-h-[48px] inline-flex items-center px-4 py-2 rounded-xl mtn-btn-primary whitespace-nowrap shrink-0"
            >
              Back to 3D Mountain
            </Link>
          </div>
        </div>

        {/* Accessible Legend */}
        <div className="mtn-card-ice p-4 flex flex-wrap items-center justify-between gap-4 text-xs text-[#405D75]">
          <div className="flex flex-wrap items-center gap-4">
            <div>
              <strong className="text-[#167A70] font-semibold">
                [✓ Goal Met]
              </strong>{' '}
              Removes 1 mountain unit (-1u)
            </div>
            <div>
              <strong className="text-[#17324D] font-semibold">[+ Setback]</strong>{' '}
              Adds 1 mountain unit (+1u, preserves past successes)
            </div>
            <div>
              <strong className="text-[#58738A] font-semibold">
                [— No Check-in]
              </strong>{' '}
              Unlogged day (0 unit change)
            </div>
          </div>
          <div className="typo-label">
            Tap any calendar day to inspect or edit its reflection journal note
          </div>
        </div>

        {/* Monthly Calendar Grid + Selected Day Journal Reflection Inspector */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Calendar Grid (8 cols) */}
          <section
            aria-label={`Monthly Check-in Calendar for ${selectedMonth}`}
            className="lg:col-span-8 mtn-card p-4 sm:p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="typo-section-heading font-stats">
                Calendar View · {selectedMonth}
              </h2>
              <span className="typo-label font-stats">
                {journalEntriesCount} journal reflection(s) recorded
              </span>
            </div>

            {visibleDays.length === 0 ? (
              <div className="p-6 text-center text-sm text-[#58738A] bg-[#F5FBFF] border border-[#D6F0FF] rounded-2xl">
                No days with reflection journal notes in {selectedMonth} yet.
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 sm:gap-4">
                {visibleDays.map((day) => {
                  let cardClass =
                    'bg-[#F5FBFF] border-[#D6F0FF] text-[#405D75] hover:bg-[#EAF7FF]';
                  let statusText = 'No check-in (0u)';

                  if (day.status === 'success') {
                    cardClass =
                      'bg-[#EAF7FF] border-[#78C6FF] text-[#17324D] hover:bg-[#BCE7FF]';
                    statusText = '✓ Goal Met (-1u)';
                  } else if (day.status === 'relapse') {
                    cardClass =
                      'bg-[#FFFFFF] border-[#9DD7FF] text-[#17324D] hover:bg-[#EAF7FF]';
                    statusText = '+ Setback (+1u)';
                  } else if (day.status === 'future') {
                    cardClass =
                      'bg-[#F5FBFF] border-[#D6F0FF] text-[#829BAD]';
                    statusText = 'Future date';
                  } else if (day.status === 'before_start') {
                    cardClass =
                      'bg-[#F5FBFF] border-[#D6F0FF] text-[#829BAD]';
                    statusText = 'Prior to start';
                  }

                  const isSelected = selectedDayDate === day.date;

                  return (
                    <button
                      key={day.date}
                      type="button"
                      onClick={() => handleSelectDay(day.date, day.checkin)}
                      data-testid={`calendar-day-${day.date}`}
                      data-status={day.status}
                      className={`p-4 rounded-2xl border text-left flex flex-col justify-between min-h-[104px] transition-colors cursor-pointer space-y-2 ${cardClass} ${
                        isSelected ? 'ring-2 ring-[#287FC0]' : ''
                      }`}
                    >
                      <div className="w-full flex items-center justify-between text-xs font-stats">
                        <span className="font-bold text-[#17324D]">
                          Day {day.date.slice(8)}
                        </span>
                        <span className="text-[11px] text-[#58738A]">
                          {day.date}
                        </span>
                      </div>

                      <div
                        className={`text-xs font-heading font-semibold ${
                          day.status === 'success'
                            ? 'text-[#167A70]'
                            : 'text-[#58738A]'
                        }`}
                      >
                        {statusText}
                      </div>

                      {day.checkin?.note ? (
                        <div
                          data-testid={`calendar-note-${day.date}`}
                          className="pt-2 border-t border-[#D6F0FF] text-[11px] text-[#17324D] line-clamp-2 leading-snug"
                        >
                          Journal: “{day.checkin.note}”
                        </div>
                      ) : day.checkin ? (
                        <div className="text-[11px] text-[#287FC0] font-semibold">
                          + Add journal note
                        </div>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* Selected Day Journal Inspector & Editor (4 cols) */}
          <aside
            aria-label="Daily Journal Inspector"
            data-testid="calendar-journal-inspector"
            className="lg:col-span-4 mtn-card p-4 sm:p-6 space-y-4"
          >
            <div className="space-y-1">
              <div className="typo-label text-[#287FC0]">
                Daily Reflection Journal
              </div>
              <h2 className="typo-section-heading font-stats">
                {selectedDayDate || 'Select a Calendar Date'}
              </h2>
            </div>

            {selectedDayRecord ? (
              <div className="space-y-4">
                <div className="p-4 rounded-2xl bg-[#F5FBFF] border border-[#D6F0FF] text-xs flex items-center justify-between">
                  <span className="text-[#58738A] font-medium">Check-in Outcome</span>
                  <span
                    className={`font-heading font-semibold ${
                      selectedDayRecord.result === 'success'
                        ? 'text-[#167A70]'
                        : 'text-[#17324D]'
                    }`}
                  >
                    {selectedDayRecord.result === 'success'
                      ? '✓ Goal Met (-1 Unit)'
                      : '+ Setback (+1 Unit)'}
                  </span>
                </div>

                <form
                  onSubmit={handleSaveJournalOnCalendar}
                  className="space-y-4"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <label
                        htmlFor="calendar-journal-textarea"
                        className="text-xs font-heading font-semibold text-[#17324D]"
                      >
                        Reflection Journal Entry
                      </label>
                      <span className="typo-label font-stats">
                        {journalDraft.length}/280
                      </span>
                    </div>
                    <textarea
                      id="calendar-journal-textarea"
                      rows={4}
                      maxLength={280}
                      value={journalDraft}
                      onChange={(e) => setJournalDraft(e.target.value)}
                      placeholder="Write or update your reflection note for this day..."
                      data-testid="calendar-journal-textarea"
                      className="w-full p-3 bg-[#F5FBFF] border border-[#D6F0FF] rounded-xl text-xs text-[#17324D] placeholder-[#58738A] focus:outline-none focus:border-[#287FC0]"
                    />
                  </div>

                  {journalFeedback && (
                    <div
                      role="status"
                      data-testid="calendar-journal-feedback"
                      className="p-4 rounded-2xl bg-[#EAF7FF] border border-[#78C6FF] text-xs font-medium text-[#167A70]"
                    >
                      {journalFeedback}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={savingJournal}
                    data-testid="save-calendar-journal-button"
                    className="w-full min-h-[48px] py-3 px-4 rounded-xl mtn-btn-primary cursor-pointer"
                  >
                    {savingJournal
                      ? 'Saving Reflection...'
                      : 'Save Reflection Note'}
                  </button>
                </form>
              </div>
            ) : (
              <div className="p-4 rounded-2xl bg-[#F5FBFF] border border-[#D6F0FF] text-xs text-[#405D75] leading-relaxed space-y-4">
                <p>
                  No check-in was logged on{' '}
                  <span className="font-stats font-semibold text-[#17324D]">
                    {selectedDayDate}
                  </span>
                  . Unlogged days are kept neutral and do not alter your
                  mountain units.
                </p>
                <Link
                  to={`/dashboard?challengeId=${challenge.id}`}
                  className="inline-block text-[#287FC0] hover:text-[#17324D] font-semibold underline underline-offset-4"
                >
                  Log a check-in & journal note on Dashboard →
                </Link>
              </div>
            )}
          </aside>
        </div>

        {/* Complete Recorded Check-in & Journal Log Table */}
        <section className="mtn-card p-4 sm:p-6 space-y-4">
          <h2 className="typo-section-heading">
            Complete Check-in & Daily Journal Archive ({checkins.length})
          </h2>

          {checkins.length === 0 ? (
            <p className="typo-body">
              No daily check-ins have been recorded on this mountain yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#D6F0FF] text-[#58738A]">
                    <th className="py-3 px-3 font-semibold">Local Date</th>
                    <th className="py-3 px-3 font-semibold">Outcome</th>
                    <th className="py-3 px-3 font-semibold">
                      Daily Reflection Journal Note
                    </th>
                    <th className="py-3 px-3 font-semibold text-right">
                      Mountain Delta
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#D6F0FF]">
                  {[...checkins].reverse().map((c) => (
                    <tr
                      key={c.id}
                      onClick={() => handleSelectDay(c.localDate, c)}
                      className="hover:bg-[#EAF7FF] cursor-pointer"
                    >
                      <td className="py-3 px-3 font-stats font-semibold text-[#17324D]">
                        {c.localDate}
                      </td>
                      <td className="py-3 px-3 font-semibold">
                        {c.result === 'success' ? (
                          <span className="text-[#167A70]">
                            ✓ Goal Met (Success)
                          </span>
                        ) : (
                          <span className="text-[#58738A]">
                            + Setback Logged (Relapse)
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-[#405D75]">
                        {c.note ? (
                          <span>“{c.note}”</span>
                        ) : (
                          <span className="text-[#829BAD]">—</span>
                        )}
                      </td>
                      <td className="py-3 px-3 font-stats font-semibold text-right">
                        {c.unitsDelta === -1 ? (
                          <span className="text-[#167A70]">-1 unit</span>
                        ) : (
                          <span className="text-[#58738A]">+1 unit</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Transparent Check-in Correction Audit Trail */}
        {corrections.length > 0 && (
          <section className="mtn-card p-4 sm:p-6 space-y-4">
            <div className="space-y-1">
              <h2 className="typo-section-heading">
                Check-in Correction Audit Trail ({corrections.length})
              </h2>
              <p className="typo-label">
                Explicit corrections are logged transparently with previous value,
                new value, reason, and UTC timestamp.
              </p>
            </div>
            <div className="space-y-2">
              {corrections.map((cor) => (
                <div
                  key={cor.id}
                  className="p-4 rounded-2xl bg-[#F5FBFF] border border-[#D6F0FF] text-xs flex flex-wrap items-center justify-between gap-2"
                >
                  <div>
                    <span className="font-stats font-semibold text-[#17324D]">
                      {cor.localDate}
                    </span>{' '}
                    · Changed from{' '}
                    <strong className="text-[#17324D]">
                      {cor.previousResult}
                    </strong>{' '}
                    to{' '}
                    <strong className="text-[#287FC0]">
                      {cor.newResult}
                    </strong>{' '}
                    ({cor.reason})
                  </div>
                  <span className="font-stats text-[#58738A]">
                    {new Date(cor.createdAt).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>

      <SiteFooter />
    </div>
  );
};

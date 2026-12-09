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
      <div className="min-h-screen bg-[#090E16] text-slate-100 flex flex-col">
        <TopNav activeChallengeId={challengeId} />
        <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-12 animate-pulse">
          <div className="h-8 w-56 bg-slate-800 rounded mb-6" />
          <div className="h-96 bg-slate-900 rounded-xl border border-slate-800" />
        </main>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen bg-[#090E16] text-slate-100 flex flex-col">
        <TopNav activeChallengeId={challengeId} />
        <main className="flex-1 max-w-4xl w-full mx-auto px-6 py-12">
          <div className="bg-[#0D1520] border border-slate-800 rounded-xl p-8">
            <h1 className="text-xl font-bold text-white">
              {error || 'No Challenge History Found'}
            </h1>
            <Link
              to="/dashboard"
              className="inline-block mt-4 px-4 py-2 text-xs font-semibold text-slate-950 bg-emerald-400 rounded-lg"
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
    <div className="min-h-screen bg-[#090E16] text-slate-100 flex flex-col">
      <TopNav activeChallengeId={challenge.id} />

      <main id="main-content" className="flex-1 max-w-7xl w-full mx-auto px-6 py-10 space-y-8">
        <div className="flex flex-wrap items-end justify-between gap-4 pb-6 border-b border-slate-800/80">
          <div>
            <div className="text-xs font-mono text-emerald-400">
              Journey Calendar & Daily Reflection Journal · {challenge.timezone}
            </div>
            <h1 className="text-3xl font-bold text-white mt-1">
              {challenge.habit?.name} — Calendar & Journal History
            </h1>
            <p className="text-sm text-slate-300 mt-1">
              Every historical success and daily reflection note is preserved.
              Missed days are shown as “No check-in” and never count as an
              automatic relapse.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div
              className="flex items-center gap-1 p-1 bg-[#0D1520] border border-slate-800 rounded-lg"
              role="group"
              aria-label="Filter Calendar Days"
            >
              <button
                type="button"
                onClick={() => setCalendarFilter('all')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  calendarFilter === 'all'
                    ? 'bg-emerald-500 text-slate-950 font-semibold'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                All Days
              </button>
              <button
                type="button"
                onClick={() => setCalendarFilter('journal_only')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  calendarFilter === 'journal_only'
                    ? 'bg-emerald-500 text-slate-950 font-semibold'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                With Journal Notes ({journalEntriesCount})
              </button>
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-300">
              <span>Month:</span>
              <input
                type="month"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="px-3 py-1.5 bg-[#0D1520] border border-slate-700 rounded-lg text-xs text-white font-mono"
              />
            </label>
            <Link
              to={`/dashboard?challengeId=${challenge.id}`}
              className="px-3.5 py-2 text-xs font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-lg whitespace-nowrap shrink-0"
            >
              Back to 3D Mountain
            </Link>
          </div>
        </div>

        {/* Accessible Legend */}
        <div className="flex flex-wrap items-center justify-between gap-4 text-xs text-slate-300 bg-[#0D1520] border border-slate-800 rounded-xl px-5 py-3.5">
          <div className="flex flex-wrap items-center gap-6">
            <div>
              <strong className="text-emerald-400 font-mono">
                [✓ Goal Met]
              </strong>{' '}
              Removes 1 mountain unit (-1u)
            </div>
            <div>
              <strong className="text-amber-400 font-mono">[+ Setback]</strong>{' '}
              Adds 1 mountain unit (+1u, preserves past successes)
            </div>
            <div>
              <strong className="text-slate-400 font-mono">
                [— No Check-in]
              </strong>{' '}
              Unlogged day (0 unit change)
            </div>
          </div>
          <div className="text-slate-400 font-mono">
            Click any calendar day to inspect or edit its reflection journal note
          </div>
        </div>

        {/* Monthly Calendar Grid + Selected Day Journal Reflection Inspector */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Calendar Grid (8 cols) */}
          <section
            aria-label={`Monthly Check-in Calendar for ${selectedMonth}`}
            className="lg:col-span-8 bg-[#0D1520] border border-slate-800 rounded-xl p-6"
          >
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-white font-mono">
                Calendar View · {selectedMonth}
              </h2>
              <span className="text-xs font-mono text-slate-400 tabular-nums">
                {journalEntriesCount} journal reflection(s) recorded
              </span>
            </div>

            {visibleDays.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-400 bg-[#090E16] border border-slate-800 rounded-xl">
                No days with reflection journal notes in {selectedMonth} yet.
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                {visibleDays.map((day) => {
                  let cardClass =
                    'bg-[#090E16] border-slate-800/80 text-slate-400 hover:border-slate-700';
                  let statusText = 'No check-in (0u)';

                  if (day.status === 'success') {
                    cardClass =
                      'bg-emerald-950/50 border-emerald-700/80 text-emerald-200 hover:border-emerald-500';
                    statusText = '✓ Goal Met (-1u)';
                  } else if (day.status === 'relapse') {
                    cardClass =
                      'bg-amber-950/50 border-amber-700/80 text-amber-200 hover:border-amber-500';
                    statusText = '+ Setback (+1u)';
                  } else if (day.status === 'future') {
                    cardClass =
                      'bg-[#090E16]/50 border-slate-800/40 text-slate-600';
                    statusText = 'Future date';
                  } else if (day.status === 'before_start') {
                    cardClass =
                      'bg-[#090E16]/50 border-slate-800/40 text-slate-600';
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
                      className={`p-3 rounded-lg border text-left flex flex-col justify-between min-h-[104px] transition-colors cursor-pointer ${cardClass} ${
                        isSelected ? 'ring-2 ring-white' : ''
                      }`}
                    >
                      <div className="w-full flex items-center justify-between text-xs font-mono tabular-nums">
                        <span className="font-semibold">
                          Day {day.date.slice(8)}
                        </span>
                        <span className="text-[11px] opacity-75">
                          {day.date}
                        </span>
                      </div>

                      <div className="text-xs font-mono font-medium mt-1.5">
                        {statusText}
                      </div>

                      {day.checkin?.note ? (
                        <div
                          data-testid={`calendar-note-${day.date}`}
                          className="mt-2 pt-1.5 border-t border-white/10 text-[11px] text-slate-100 line-clamp-2 leading-snug"
                        >
                          Journal: “{day.checkin.note}”
                        </div>
                      ) : day.checkin ? (
                        <div className="mt-2 text-[11px] text-slate-400/80">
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
            className="lg:col-span-4 bg-[#0D1520] border border-slate-800 rounded-xl p-6 space-y-4"
          >
            <div>
              <div className="text-xs font-mono text-emerald-400">
                Daily Reflection Journal
              </div>
              <h2 className="text-lg font-bold text-white mt-0.5 font-mono">
                {selectedDayDate || 'Select a Calendar Date'}
              </h2>
            </div>

            {selectedDayRecord ? (
              <div className="space-y-4">
                <div className="p-3 rounded-lg bg-[#090E16] border border-slate-800 text-xs flex items-center justify-between">
                  <span className="text-slate-400">Check-in Outcome</span>
                  <span
                    className={`font-mono font-semibold ${
                      selectedDayRecord.result === 'success'
                        ? 'text-emerald-400'
                        : 'text-amber-400'
                    }`}
                  >
                    {selectedDayRecord.result === 'success'
                      ? '✓ Goal Met (-1 Unit)'
                      : '+ Setback (+1 Unit)'}
                  </span>
                </div>

                <form
                  onSubmit={handleSaveJournalOnCalendar}
                  className="space-y-3"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <label
                        htmlFor="calendar-journal-textarea"
                        className="text-xs font-semibold text-slate-200"
                      >
                        Reflection Journal Entry
                      </label>
                      <span className="text-[11px] font-mono text-slate-500 tabular-nums">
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
                      className="mt-1.5 w-full px-3 py-2.5 bg-[#090E16] border border-slate-700 rounded-lg text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-400"
                    />
                  </div>

                  {journalFeedback && (
                    <div
                      role="status"
                      data-testid="calendar-journal-feedback"
                      className="p-2.5 rounded-lg bg-emerald-950/50 border border-emerald-700 text-xs text-emerald-200"
                    >
                      {journalFeedback}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={savingJournal}
                    data-testid="save-calendar-journal-button"
                    className="w-full py-2.5 px-4 text-xs font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
                  >
                    {savingJournal
                      ? 'Saving Reflection...'
                      : 'Save Reflection Note'}
                  </button>
                </form>
              </div>
            ) : (
              <div className="p-4 rounded-lg bg-[#090E16] border border-slate-800 text-xs text-slate-400 leading-relaxed space-y-3">
                <p>
                  No check-in was logged on{' '}
                  <span className="font-mono text-white">
                    {selectedDayDate}
                  </span>
                  . Unlogged days are kept neutral and do not alter your
                  mountain units.
                </p>
                <Link
                  to={`/dashboard?challengeId=${challenge.id}`}
                  className="inline-block text-emerald-400 hover:text-emerald-300 underline underline-offset-4"
                >
                  Log a check-in & journal note on Dashboard →
                </Link>
              </div>
            )}
          </aside>
        </div>

        {/* Complete Recorded Check-in & Journal Log Table */}
        <section className="bg-[#0D1520] border border-slate-800 rounded-xl p-6">
          <h2 className="text-lg font-bold text-white mb-4">
            Complete Check-in & Daily Journal Archive ({checkins.length})
          </h2>

          {checkins.length === 0 ? (
            <p className="text-sm text-slate-400">
              No daily check-ins have been recorded on this mountain yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400">
                    <th className="py-2.5 px-3 font-medium">Local Date</th>
                    <th className="py-2.5 px-3 font-medium">Outcome</th>
                    <th className="py-2.5 px-3 font-medium">
                      Daily Reflection Journal Note
                    </th>
                    <th className="py-2.5 px-3 font-medium text-right">
                      Mountain Delta
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {[...checkins].reverse().map((c) => (
                    <tr
                      key={c.id}
                      onClick={() => handleSelectDay(c.localDate, c)}
                      className="hover:bg-slate-900/60 cursor-pointer"
                    >
                      <td className="py-2.5 px-3 font-mono text-slate-200 tabular-nums">
                        {c.localDate}
                      </td>
                      <td className="py-2.5 px-3 font-medium">
                        {c.result === 'success' ? (
                          <span className="text-emerald-400">
                            ✓ Goal Met (Success)
                          </span>
                        ) : (
                          <span className="text-amber-400">
                            + Setback Logged (Relapse)
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-slate-200">
                        {c.note ? (
                          <span>“{c.note}”</span>
                        ) : (
                          <span className="text-slate-500">—</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-right tabular-nums">
                        {c.unitsDelta === -1 ? (
                          <span className="text-emerald-400">-1 unit</span>
                        ) : (
                          <span className="text-amber-400">+1 unit</span>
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
          <section className="bg-[#0D1520] border border-slate-800 rounded-xl p-6">
            <h2 className="text-lg font-bold text-white mb-2">
              Check-in Correction Audit Trail ({corrections.length})
            </h2>
            <p className="text-xs text-slate-400 mb-4">
              Explicit corrections are logged transparently with previous value,
              new value, reason, and UTC timestamp.
            </p>
            <div className="space-y-2">
              {corrections.map((cor) => (
                <div
                  key={cor.id}
                  className="p-3 rounded-lg bg-[#090E16] border border-slate-800 text-xs flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <span className="font-mono text-white">
                      {cor.localDate}
                    </span>{' '}
                    · Changed from{' '}
                    <strong className="text-slate-200">
                      {cor.previousResult}
                    </strong>{' '}
                    to{' '}
                    <strong className="text-emerald-400">
                      {cor.newResult}
                    </strong>{' '}
                    ({cor.reason})
                  </div>
                  <span className="font-mono text-slate-500 tabular-nums">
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

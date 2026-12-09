import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { TopNav } from '../components/layout/TopNav.tsx';
import { SiteFooter } from '../components/layout/SiteFooter.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { calculateProgressMetrics } from '../engine/progress-engine.ts';
import { ChallengeRecord } from '../types/mountain.ts';

export const MountainsPage: React.FC = () => {
  const { apiFetch } = useAuth();
  const navigate = useNavigate();
  const [challenges, setChallenges] = useState<ChallengeRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filterStatus, setFilterStatus] = useState<'all' | 'active' | 'completed'>('all');

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const res = await apiFetch<{ challenges: ChallengeRecord[] }>(
          '/api/challenges',
        );
        if (active) setChallenges(res.challenges);
      } catch (err: unknown) {
        if (active) {
          setError(
            err instanceof Error ? err.message : 'Failed to load mountains.',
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
  }, [apiFetch]);

  const filtered = challenges.filter((c) => {
    if (filterStatus === 'all') return true;
    return c.status === filterStatus;
  });

  return (
    <div className="min-h-screen bg-[#090E16] text-slate-100 flex flex-col">
      <TopNav activeChallengeId={challenges[0]?.id} />

      <main id="main-content" className="flex-1 max-w-7xl w-full mx-auto px-6 py-10 space-y-8">
        <div className="flex flex-wrap items-end justify-between gap-4 pb-6 border-b border-slate-800/80">
          <div>
            <div className="text-xs font-mono text-emerald-400">
              Your Mountain Range · Persisted Challenges
            </div>
            <h1 className="text-3xl font-bold text-white mt-1">
              Your 66-Unit Mountains
            </h1>
            <p className="text-sm text-slate-300 mt-1">
              Each challenge generates a unique deterministic 3D terrain seeded
              to your habit journey.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div
              className="flex items-center gap-1 p-1 bg-[#0D1520] border border-slate-800 rounded-lg"
              role="group"
              aria-label="Filter Mountains by Status"
            >
              {(
                [
                  ['all', 'All Mountains'],
                  ['active', 'Active'],
                  ['completed', 'Completed'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setFilterStatus(key)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    filterStatus === key
                      ? 'bg-emerald-500 text-slate-950 font-semibold'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => navigate('/onboarding')}
              className="px-4 py-2 text-xs font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Start New 66-Unit Mountain
            </button>
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 animate-pulse">
            <div className="h-52 bg-slate-900 rounded-xl border border-slate-800" />
            <div className="h-52 bg-slate-900 rounded-xl border border-slate-800" />
          </div>
        ) : error ? (
          <div
            role="alert"
            className="p-6 bg-[#0D1520] border border-red-800 rounded-xl text-sm text-red-200"
          >
            {error}
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-10 bg-[#0D1520] border border-slate-800 rounded-xl text-center">
            <h2 className="text-lg font-bold text-white">
              No Mountains Found in This Filter
            </h2>
            <p className="text-sm text-slate-400 mt-1">
              Create a new 66-unit challenge or switch the status filter above.
            </p>
            <button
              type="button"
              onClick={() => navigate('/onboarding')}
              className="mt-5 px-4 py-2 text-xs font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-lg cursor-pointer"
            >
              Create 66-Unit Challenge
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {filtered.map((c) => {
              const progress = calculateProgressMetrics(
                c.remainingUnits,
                c.initialUnits,
              );
              return (
                <div
                  key={c.id}
                  className="bg-[#0D1520] border border-slate-800 rounded-xl p-6 flex flex-col justify-between space-y-5"
                >
                  <div>
                    <div className="flex items-center justify-between text-xs font-mono text-slate-400 tabular-nums">
                      <span>
                        Started {c.startDate} · {c.timezone}
                      </span>
                      <span
                        className={
                          c.status === 'completed'
                            ? 'text-emerald-400 font-semibold'
                            : 'text-slate-300'
                        }
                      >
                        {c.status.toUpperCase()}
                      </span>
                    </div>

                    <h2 className="text-xl font-bold text-white mt-1.5">
                      {c.habit?.name || 'Mountain Challenge'}
                    </h2>
                    {c.habit?.successCriteria && (
                      <p className="text-xs text-slate-300 mt-1">
                        Criteria: {c.habit.successCriteria}
                      </p>
                    )}
                  </div>

                  <div className="space-y-3">
                    <div className="grid grid-cols-3 gap-3 text-xs bg-[#090E16] p-3.5 rounded-lg border border-slate-800/80">
                      <div>
                        <span className="text-slate-400 block">
                          Remaining Units
                        </span>
                        <span className="text-base font-bold text-white font-mono tabular-nums">
                          {c.remainingUnits} / {c.initialUnits}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block">
                          Successful Days
                        </span>
                        <span className="text-base font-bold text-emerald-400 font-mono tabular-nums">
                          {c.successfulDays}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block">Setbacks</span>
                        <span className="text-base font-bold text-amber-400 font-mono tabular-nums">
                          {c.relapseCount}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                      <span className="text-xs font-mono text-slate-400 tabular-nums">
                        Net Progress: {progress.netProgressPercent}% · Seed{' '}
                        {c.terrainSeed.slice(0, 10)}
                      </span>
                      <div className="flex items-center gap-2">
                        <Link
                          to={`/dashboard?challengeId=${c.id}`}
                          className="px-3.5 py-1.5 text-xs font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-lg transition-colors"
                        >
                          Open 3D Mountain
                        </Link>
                        <Link
                          to={`/history/${c.id}`}
                          className="px-3 py-1.5 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors"
                        >
                          History
                        </Link>
                        <Link
                          to={`/analytics/${c.id}`}
                          className="px-3 py-1.5 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors"
                        >
                          Analytics
                        </Link>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      <SiteFooter />
    </div>
  );
};

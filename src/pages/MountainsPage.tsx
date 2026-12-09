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
    <div className="min-h-screen bg-[#F5FBFF] text-[#405D75] flex flex-col">
      <TopNav activeChallengeId={challenges[0]?.id} />

      <main
        id="main-content"
        className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6"
      >
        <div className="flex flex-wrap items-end justify-between gap-4 pb-6 border-b border-[#D6F0FF]">
          <div className="space-y-2">
            <div className="typo-label text-[#287FC0]">
              Your Mountain Range · Persisted Challenges
            </div>
            <h1 className="typo-page-heading">
              Your 66-Unit Mountains
            </h1>
            <p className="typo-body">
              Each challenge generates a unique deterministic 3D terrain seeded
              to your habit journey.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              className="flex items-center gap-2 p-2 bg-[#EAF7FF] border border-[#D6F0FF] rounded-xl"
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
                  className={`min-h-[40px] px-3 py-1.5 text-xs font-heading font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    filterStatus === key
                      ? 'bg-[#287FC0] text-[#FFFFFF] shadow-xs'
                      : 'text-[#405D75] hover:bg-[#BCE7FF] hover:text-[#17324D]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => navigate('/onboarding')}
              className="min-h-[48px] px-4 py-2 rounded-xl mtn-btn-primary whitespace-nowrap shrink-0 cursor-pointer"
            >
              Start New 66-Unit Mountain
            </button>
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 animate-pulse">
            <div className="h-52 bg-[#EAF7FF] rounded-2xl border border-[#D6F0FF]" />
            <div className="h-52 bg-[#EAF7FF] rounded-2xl border border-[#D6F0FF]" />
          </div>
        ) : error ? (
          <div
            role="alert"
            className="p-4 mtn-card text-sm text-[#991B1B]"
          >
            {error}
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-6 mtn-card text-center space-y-4">
            <h2 className="typo-card-heading">
              No Mountains Found in This Filter
            </h2>
            <p className="typo-body">
              Create a new 66-unit challenge or switch the status filter above.
            </p>
            <button
              type="button"
              onClick={() => navigate('/onboarding')}
              className="min-h-[48px] px-5 py-2.5 rounded-xl mtn-btn-primary cursor-pointer"
            >
              Create 66-Unit Challenge
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filtered.map((c) => {
              const progress = calculateProgressMetrics(
                c.remainingUnits,
                c.initialUnits,
              );
              return (
                <div
                  key={c.id}
                  className="mtn-card p-4 sm:p-6 flex flex-col justify-between space-y-4"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between typo-label font-stats">
                      <span>
                        Started {c.startDate} · {c.timezone}
                      </span>
                      <span
                        className={
                          c.status === 'completed'
                            ? 'text-[#167A70] font-semibold'
                            : 'text-[#287FC0] font-semibold'
                        }
                      >
                        {c.status === 'completed' ? 'Completed' : 'Active'}
                      </span>
                    </div>

                    <h2 className="typo-section-heading">
                      {c.habit?.name || 'Mountain Challenge'}
                    </h2>
                    {c.habit?.successCriteria && (
                      <p className="text-xs text-[#405D75] leading-relaxed">
                        Criteria: {c.habit.successCriteria}
                      </p>
                    )}
                  </div>

                  <div className="space-y-4">
                    <div className="grid grid-cols-3 gap-2 text-xs bg-[#F5FBFF] p-4 rounded-2xl border border-[#D6F0FF]">
                      <div className="space-y-1">
                        <span className="typo-label block">
                          Remaining Units
                        </span>
                        <span className="text-xl font-extrabold text-[#17324D] font-stats">
                          {c.remainingUnits} / {c.initialUnits}
                        </span>
                      </div>
                      <div className="space-y-1">
                        <span className="typo-label block">
                          Successful Days
                        </span>
                        <span className="text-xl font-extrabold text-[#167A70] font-stats">
                          {c.successfulDays}
                        </span>
                      </div>
                      <div className="space-y-1">
                        <span className="typo-label block">Setbacks</span>
                        <span className="text-xl font-extrabold text-[#17324D] font-stats">
                          {c.relapseCount}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="typo-label font-stats">
                        Net Progress: {progress.netProgressPercent}% · Seed{' '}
                        {c.terrainSeed.slice(0, 10)}
                      </span>
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          to={`/dashboard?challengeId=${c.id}`}
                          className="min-h-[48px] inline-flex items-center px-4 py-2 rounded-xl mtn-btn-primary"
                        >
                          Open 3D Mountain
                        </Link>
                        <Link
                          to={`/history/${c.id}`}
                          className="min-h-[48px] inline-flex items-center px-4 py-2 rounded-xl mtn-btn-surface"
                        >
                          History
                        </Link>
                        <Link
                          to={`/analytics/${c.id}`}
                          className="min-h-[48px] inline-flex items-center px-4 py-2 rounded-xl mtn-btn-surface"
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

import React, { Suspense, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ResponsivePageShell } from '../components/layout/ResponsiveLayout.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { calculateProgressMetrics } from '../engine/progress-engine.ts';
import { ChallengeRecord } from '../types/mountain.ts';
import MountainViewport3D from '../components/mountain/MountainViewport3D.tsx';

export const MountainsPage: React.FC = () => {
  const { apiFetch } = useAuth();
  const navigate = useNavigate();
  const [challenges, setChallenges] = useState<ChallengeRecord[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filterStatus, setFilterStatus] = useState<
    'all' | 'active' | 'completed'
  >('all');

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const res = await apiFetch<{ challenges: ChallengeRecord[] }>(
          '/api/challenges',
        );
        if (active) {
          setChallenges(res.challenges);
          const defaultTarget =
            res.challenges.find((c) => c.status === 'active') ||
            res.challenges[0];
          if (defaultTarget) {
            setSelectedId(defaultTarget.id);
          }
        }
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

  const selectedMountain =
    filtered.find((c) => c.id === selectedId) ||
    filtered[0] ||
    challenges[0] ||
    null;

  return (
    <ResponsivePageShell activeChallengeId={selectedMountain?.id}>
      <div className="mtn-grid">
        {/* Header Bar */}
        <div className="mtn-col-full flex flex-wrap items-end justify-between gap-4 pb-6 border-b border-[#D6F0FF]">
          <div className="space-y-2">
            <div className="typo-label text-[#287FC0]">
              Your Mountain Range · Persisted Challenges
            </div>
            <h1 className="typo-page-heading">Your 66-Unit Mountains</h1>
            <p className="typo-body">
              Select any mountain to inspect its live 3D terrain, progress
              statistics, and daily check-in actions.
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
          <>
            <div className="mtn-col-list h-80 bg-[#EAF7FF] rounded-2xl border border-[#D6F0FF] animate-pulse" />
            <div className="mtn-col-detail h-96 bg-[#EAF7FF] rounded-2xl border border-[#D6F0FF] animate-pulse" />
          </>
        ) : error ? (
          <div
            role="alert"
            className="mtn-col-full p-4 mtn-card text-sm text-[#991B1B]"
          >
            {error}
          </div>
        ) : filtered.length === 0 ? (
          <div className="mtn-col-full p-6 mtn-card text-center space-y-4">
            <h2 className="typo-card-heading">
              No Mountains Found in This Filter
            </h2>
            <p className="typo-body mx-auto">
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
          <>
            {/* Column 1: Mountain List (4 cols on Mobile, 3 of 8 cols on Tablet, 5 of 12 cols on Desktop) */}
            <div
              aria-label="Mountain Challenges List"
              data-testid="mountains-master-list"
              className="mtn-col-list space-y-4"
            >
              <div className="flex items-center justify-between px-1">
                <span className="typo-label font-semibold text-[#17324D]">
                  Mountain Range ({filtered.length})
                </span>
                <span className="typo-label">Select to preview 3D peak</span>
              </div>

              <div className="space-y-4">
                {filtered.map((c) => {
                  const progress = calculateProgressMetrics(
                    c.remainingUnits,
                    c.initialUnits,
                  );
                  const isSelected = selectedMountain?.id === c.id;

                  return (
                    <div
                      key={c.id}
                      onClick={() => setSelectedId(c.id)}
                      className={`mtn-card p-4 sm:p-6 transition-all cursor-pointer space-y-4 ${
                        isSelected
                          ? 'ring-2 ring-[#287FC0] bg-[#EAF7FF]/55 border-[#78C6FF]'
                          : 'hover:bg-[#F5FBFF]'
                      }`}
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

                        <h2 className="typo-card-heading">
                          {c.habit?.name || 'Mountain Challenge'}
                        </h2>
                        {c.habit?.successCriteria && (
                          <p className="text-xs text-[#405D75] leading-relaxed">
                            Criteria: {c.habit.successCriteria}
                          </p>
                        )}
                      </div>

                      <div className="grid grid-cols-3 gap-2 text-xs bg-[#FFFFFF] p-3 rounded-2xl border border-[#D6F0FF]">
                        <div className="space-y-1">
                          <span className="typo-label block">Remaining</span>
                          <span className="text-base font-extrabold text-[#17324D] font-stats">
                            {c.remainingUnits}/{c.initialUnits}u
                          </span>
                        </div>
                        <div className="space-y-1">
                          <span className="typo-label block">Successes</span>
                          <span className="text-base font-extrabold text-[#167A70] font-stats">
                            {c.successfulDays}d
                          </span>
                        </div>
                        <div className="space-y-1">
                          <span className="typo-label block">Progress</span>
                          <span className="text-base font-extrabold text-[#287FC0] font-stats">
                            {progress.netProgressPercent}%
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <Link
                          to={`/dashboard?challengeId=${c.id}`}
                          onClick={(e) => e.stopPropagation()}
                          className="min-h-[48px] inline-flex items-center px-4 py-2 rounded-xl mtn-btn-primary text-xs"
                        >
                          Open 3D Mountain
                        </Link>
                        <div className="flex items-center gap-2">
                          <Link
                            to={`/history/${c.id}`}
                            onClick={(e) => e.stopPropagation()}
                            className="min-h-[48px] inline-flex items-center px-3 py-2 rounded-xl mtn-btn-surface text-xs"
                          >
                            History
                          </Link>
                          <Link
                            to={`/analytics/${c.id}`}
                            onClick={(e) => e.stopPropagation()}
                            className="min-h-[48px] inline-flex items-center px-3 py-2 rounded-xl mtn-btn-surface text-xs"
                          >
                            Analytics
                          </Link>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Column 2: Selected Mountain Details & Live 3D Visualization Side-by-Side
                (4 cols on Mobile, 5 of 8 cols on Tablet, 7 of 12 cols on Desktop) */}
            {selectedMountain && (
              <div
                aria-label="Selected Mountain Details"
                data-testid="mountains-detail-panel"
                className="mtn-col-detail mtn-card p-4 sm:p-6 space-y-6"
              >
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#D6F0FF] pb-4">
                  <div className="space-y-1">
                    <div className="typo-label text-[#287FC0]">
                      Selected Mountain Inspector · Seed{' '}
                      {selectedMountain.terrainSeed.slice(0, 10)}
                    </div>
                    <h2 className="typo-section-heading">
                      {selectedMountain.habit?.name || 'Mountain Challenge'}
                    </h2>
                    {selectedMountain.habit?.successCriteria && (
                      <p className="typo-body text-sm">
                        {selectedMountain.habit.successCriteria}
                      </p>
                    )}
                  </div>

                  <Link
                    to={`/dashboard?challengeId=${selectedMountain.id}`}
                    className="min-h-[48px] inline-flex items-center px-4 py-2 rounded-xl mtn-btn-primary whitespace-nowrap shrink-0"
                  >
                    Daily Check-In & Journal →
                  </Link>
                </div>

                {/* Live 3D Mountain Visualization for Selected Mountain */}
                <div className="w-full h-[320px] sm:h-[380px] lg:h-[420px]">
                  <Suspense
                    fallback={
                      <div className="w-full h-full bg-[#EAF7FF] border border-[#D6F0FF] rounded-2xl flex items-center justify-center text-sm font-medium text-[#58738A]">
                        Loading 3D mountain preview...
                      </div>
                    }
                  >
                    <MountainViewport3D
                      seed={selectedMountain.terrainSeed}
                      remainingUnits={selectedMountain.remainingUnits}
                      initialUnits={selectedMountain.initialUnits}
                      successfulDays={selectedMountain.successfulDays}
                      relapseCount={selectedMountain.relapseCount}
                    />
                  </Suspense>
                </div>

                {/* Organized Statistics Card Group */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="p-3 rounded-2xl bg-[#F5FBFF] border border-[#D6F0FF] space-y-1">
                    <span className="typo-label block">Remaining Units</span>
                    <span className="text-2xl font-extrabold text-[#17324D] font-stats">
                      {selectedMountain.remainingUnits}u
                    </span>
                  </div>
                  <div className="p-3 rounded-2xl bg-[#F5FBFF] border border-[#D6F0FF] space-y-1">
                    <span className="typo-label block">Net Progress</span>
                    <span className="text-2xl font-extrabold text-[#287FC0] font-stats">
                      {
                        calculateProgressMetrics(
                          selectedMountain.remainingUnits,
                          selectedMountain.initialUnits,
                        ).netProgressPercent
                      }
                      %
                    </span>
                  </div>
                  <div className="p-3 rounded-2xl bg-[#F5FBFF] border border-[#D6F0FF] space-y-1">
                    <span className="typo-label block">Successful Days</span>
                    <span className="text-2xl font-extrabold text-[#167A70] font-stats">
                      {selectedMountain.successfulDays}
                    </span>
                  </div>
                  <div className="p-3 rounded-2xl bg-[#F5FBFF] border border-[#D6F0FF] space-y-1">
                    <span className="typo-label block">Setbacks</span>
                    <span className="text-2xl font-extrabold text-[#17324D] font-stats">
                      {selectedMountain.relapseCount}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </ResponsivePageShell>
  );
};

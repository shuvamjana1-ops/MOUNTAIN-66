import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { TopNav } from '../components/layout/TopNav.tsx';
import { SiteFooter } from '../components/layout/SiteFooter.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { ACHIEVEMENT_MILESTONES } from '../engine/progress-engine.ts';
import {
  AchievementRecord,
  ChallengeAnalyticsSummary,
  ChallengeRecord,
} from '../types/mountain.ts';

interface AnalyticsDetailResponse {
  challenge: ChallengeRecord;
  achievements: AchievementRecord[];
  analytics: ChallengeAnalyticsSummary;
}

export const AnalyticsPage: React.FC = () => {
  const { challengeId } = useParams<{ challengeId: string }>();
  const { apiFetch } = useAuth();

  const [data, setData] = useState<AnalyticsDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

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
        const detail = await apiFetch<AnalyticsDetailResponse>(
          `/api/challenges/${targetId}`,
        );
        if (active) setData(detail);
      } catch (err: unknown) {
        if (active) {
          setError(
            err instanceof Error ? err.message : 'Failed to load analytics.',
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

  if (loading) {
    return (
      <div className="min-h-screen bg-[#090E16] text-slate-100 flex flex-col">
        <TopNav activeChallengeId={challengeId} />
        <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-12 animate-pulse">
          <div className="h-8 w-64 bg-slate-800 rounded mb-6" />
          <div className="h-80 bg-slate-900 rounded-xl border border-slate-800" />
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
              {error || 'No Analytics Data Found'}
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

  const { challenge, achievements, analytics } = data;

  return (
    <div className="min-h-screen bg-[#090E16] text-slate-100 flex flex-col">
      <TopNav activeChallengeId={challenge.id} />

      <main id="main-content" className="flex-1 max-w-7xl w-full mx-auto px-6 py-10 space-y-8">
        <div className="flex flex-wrap items-end justify-between gap-4 pb-6 border-b border-slate-800/80">
          <div>
            <div className="text-xs font-mono text-emerald-400">
              Mountain Telemetry & Streak Separation
            </div>
            <h1 className="text-3xl font-bold text-white mt-1">
              {challenge.habit?.name} — Journey Analytics
            </h1>
            <p className="text-sm text-slate-300 mt-1 max-w-2xl">
              Consecutive streaks and overall mountain progress are tracked
              independently. A broken streak never resets your mountain units or
              cumulative successful days.
            </p>
          </div>

          <Link
            to={`/dashboard?challengeId=${challenge.id}`}
            className="px-4 py-2 text-xs font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-lg whitespace-nowrap shrink-0"
          >
            Back to 3D Mountain
          </Link>
        </div>

        {/* 6-Metric Summary Grid */}
        <section
          aria-label="Analytics Key Metrics"
          className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4"
        >
          <div className="bg-[#0D1520] border border-slate-800 rounded-xl p-4">
            <div className="text-xs text-slate-400">Remaining Units</div>
            <div className="text-2xl font-bold text-white font-mono tabular-nums mt-1">
              {analytics.remainingUnits}u
            </div>
            <div className="text-[11px] text-slate-400 mt-1">
              From {analytics.initialUnits}u initial
            </div>
          </div>

          <div className="bg-[#0D1520] border border-slate-800 rounded-xl p-4">
            <div className="text-xs text-slate-400">Successful Days</div>
            <div className="text-2xl font-bold text-emerald-400 font-mono tabular-nums mt-1">
              {analytics.successfulDays}
            </div>
            <div className="text-[11px] text-slate-400 mt-1">
              Cumulative total
            </div>
          </div>

          <div className="bg-[#0D1520] border border-slate-800 rounded-xl p-4">
            <div className="text-xs text-slate-400">Reported Setbacks</div>
            <div className="text-2xl font-bold text-amber-400 font-mono tabular-nums mt-1">
              {analytics.relapseCount}
            </div>
            <div className="text-[11px] text-slate-400 mt-1">
              +1 unit per event
            </div>
          </div>

          <div className="bg-[#0D1520] border border-slate-800 rounded-xl p-4">
            <div className="text-xs text-slate-400">Calendar Duration</div>
            <div className="text-2xl font-bold text-white font-mono tabular-nums mt-1">
              {analytics.calendarDurationDays}d
            </div>
            <div className="text-[11px] text-slate-400 mt-1">
              {analytics.missedDaysCount} unlogged day(s)
            </div>
          </div>

          <div className="bg-[#0D1520] border border-slate-800 rounded-xl p-4">
            <div className="text-xs text-slate-400">Current Success Streak</div>
            <div className="text-2xl font-bold text-white font-mono tabular-nums mt-1">
              {analytics.currentSuccessStreak}d
            </div>
            <div className="text-[11px] text-slate-400 mt-1">
              Consecutive daily goals
            </div>
          </div>

          <div className="bg-[#0D1520] border border-slate-800 rounded-xl p-4">
            <div className="text-xs text-slate-400">Longest Success Streak</div>
            <div className="text-2xl font-bold text-emerald-400 font-mono tabular-nums mt-1">
              {analytics.longestSuccessStreak}d
            </div>
            <div className="text-[11px] text-slate-400 mt-1">
              Personal best run
            </div>
          </div>
        </section>

        {/* Recharts Elevation Profile Over Time */}
        <section
          aria-label="Mountain Units Elevation Chart"
          className="bg-[#0D1520] border border-slate-800 rounded-xl p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 mb-6">
            <div>
              <h2 className="text-lg font-bold text-white">
                Remaining Mountain Units Over Time
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Tracks your mountain elevation from 66 initial units toward the
                0-unit valley of completion.
              </p>
            </div>
            <div className="text-xs font-mono text-emerald-400 tabular-nums">
              Net Progress: {analytics.netProgressPercent}%
            </div>
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={analytics.elevationTimeline}
                margin={{ top: 10, right: 20, left: 0, bottom: 5 }}
              >
                <defs>
                  <linearGradient
                    id="mountainUnitsGrad"
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <stop offset="5%" stopColor="#10B981" stopOpacity={0.45} />
                    <stop offset="95%" stopColor="#10B981" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                <XAxis
                  dataKey="date"
                  stroke="#64748B"
                  tick={{ fill: '#94A3B8', fontSize: 11 }}
                />
                <YAxis
                  stroke="#64748B"
                  tick={{ fill: '#94A3B8', fontSize: 11 }}
                  domain={[0, 'auto']}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0B121B',
                    borderColor: '#334155',
                    borderRadius: '8px',
                    fontSize: '12px',
                    color: '#F8FAFC',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="remainingUnits"
                  name="Remaining Units"
                  stroke="#34D399"
                  strokeWidth={2}
                  fill="url(#mountainUnitsGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Non-Punitive Achievement Badges */}
        <section className="bg-[#0D1520] border border-slate-800 rounded-xl p-6">
          <h2 className="text-lg font-bold text-white">
            Non-Punitive Milestone Badges (7 · 14 · 30 · 45 · 66 Successful Days)
          </h2>
          <p className="text-xs text-slate-400 mt-1 mb-5">
            Each badge reflects cumulative successful days logged on this
            challenge. Reaching a milestone does not guarantee permanent habit
            change—it honors the days you showed up.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {ACHIEVEMENT_MILESTONES.map((m) => {
              const unlocked = achievements.find(
                (a) => a.achievementType === m.type,
              );
              const isUnlocked =
                Boolean(unlocked) ||
                (m.requiredSuccessfulDays !== undefined &&
                  challenge.successfulDays >= m.requiredSuccessfulDays) ||
                (m.requiresCompletion && challenge.remainingUnits === 0);

              return (
                <div
                  key={m.type}
                  className={`p-4 rounded-xl border ${
                    isUnlocked
                      ? 'bg-emerald-950/30 border-emerald-700/70'
                      : 'bg-[#090E16] border-slate-800 opacity-75'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs font-mono">
                    <span
                      className={
                        isUnlocked ? 'text-emerald-400' : 'text-slate-500'
                      }
                    >
                      {isUnlocked ? '✓ EARNED' : 'IN PROGRESS'}
                    </span>
                    <span className="text-slate-400">{m.subtitle}</span>
                  </div>
                  <h3 className="text-sm font-semibold text-white mt-1.5">
                    {m.title}
                  </h3>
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

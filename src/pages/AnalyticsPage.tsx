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
      <div className="min-h-screen bg-[#F5FBFF] text-[#405D75] flex flex-col">
        <TopNav activeChallengeId={challengeId} />
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 animate-pulse space-y-6">
          <div className="h-8 w-64 bg-[#D6F0FF] rounded-xl" />
          <div className="h-80 bg-[#EAF7FF] rounded-2xl border border-[#D6F0FF]" />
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
              {error || 'No Analytics Data Found'}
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

  const { challenge, achievements, analytics } = data;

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
              Mountain Telemetry & Streak Separation
            </div>
            <h1 className="typo-page-heading">
              {challenge.habit?.name} — Journey Analytics
            </h1>
            <p className="typo-body max-w-2xl">
              Consecutive streaks and overall mountain progress are tracked
              independently. A broken streak never resets your mountain units or
              cumulative successful days.
            </p>
          </div>

          <Link
            to={`/dashboard?challengeId=${challenge.id}`}
            className="min-h-[48px] inline-flex items-center px-4 py-2 rounded-xl mtn-btn-primary whitespace-nowrap shrink-0"
          >
            Back to 3D Mountain
          </Link>
        </div>

        {/* 6-Metric Summary Grid with Large Plus Jakarta Sans Statistics */}
        <section
          aria-label="Analytics Key Metrics"
          className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4"
        >
          <div className="mtn-card p-4 space-y-2">
            <div className="typo-label">Remaining Units</div>
            <div className="text-3xl font-extrabold text-[#17324D] font-stats">
              {analytics.remainingUnits}u
            </div>
            <div className="typo-label">
              From {analytics.initialUnits}u initial
            </div>
          </div>

          <div className="mtn-card p-4 space-y-2">
            <div className="typo-label">Successful Days</div>
            <div className="text-3xl font-extrabold text-[#167A70] font-stats">
              {analytics.successfulDays}
            </div>
            <div className="typo-label">
              Cumulative total
            </div>
          </div>

          <div className="mtn-card p-4 space-y-2">
            <div className="typo-label">Reported Setbacks</div>
            <div className="text-3xl font-extrabold text-[#17324D] font-stats">
              {analytics.relapseCount}
            </div>
            <div className="typo-label">
              +1 unit per event
            </div>
          </div>

          <div className="mtn-card p-4 space-y-2">
            <div className="typo-label">Calendar Duration</div>
            <div className="text-3xl font-extrabold text-[#17324D] font-stats">
              {analytics.calendarDurationDays}d
            </div>
            <div className="typo-label">
              {analytics.missedDaysCount} unlogged day(s)
            </div>
          </div>

          <div className="mtn-card p-4 space-y-2">
            <div className="typo-label">Current Success Streak</div>
            <div className="text-3xl font-extrabold text-[#287FC0] font-stats">
              {analytics.currentSuccessStreak}d
            </div>
            <div className="typo-label">
              Consecutive daily goals
            </div>
          </div>

          <div className="mtn-card p-4 space-y-2">
            <div className="typo-label">Longest Success Streak</div>
            <div className="text-3xl font-extrabold text-[#167A70] font-stats">
              {analytics.longestSuccessStreak}d
            </div>
            <div className="typo-label">
              Personal best run
            </div>
          </div>
        </section>

        {/* Recharts Elevation Profile Over Time */}
        <section
          aria-label="Mountain Units Elevation Chart"
          className="mtn-card p-4 sm:p-6 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="space-y-1">
              <h2 className="typo-section-heading">
                Remaining Mountain Units Over Time
              </h2>
              <p className="typo-label">
                Tracks your mountain elevation from 66 initial units toward the
                0-unit valley of completion.
              </p>
            </div>
            <div className="text-sm font-stats font-bold text-[#287FC0]">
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
                    <stop offset="5%" stopColor="#78C6FF" stopOpacity={0.55} />
                    <stop offset="95%" stopColor="#D6F0FF" stopOpacity={0.1} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#D6F0FF" />
                <XAxis
                  dataKey="date"
                  stroke="#58738A"
                  tick={{ fill: '#58738A', fontSize: 11 }}
                />
                <YAxis
                  stroke="#58738A"
                  tick={{ fill: '#58738A', fontSize: 11 }}
                  domain={[0, 'auto']}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#D6F0FF',
                    borderRadius: '12px',
                    fontSize: '12px',
                    color: '#17324D',
                    boxShadow: '0 8px 24px rgba(23, 50, 77, 0.08)',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="remainingUnits"
                  name="Remaining Units"
                  stroke="#287FC0"
                  strokeWidth={2.5}
                  fill="url(#mountainUnitsGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Non-Punitive Achievement Badges */}
        <section className="mtn-card p-4 sm:p-6 space-y-4">
          <div className="space-y-1">
            <h2 className="typo-section-heading">
              Non-Punitive Milestone Badges (7 · 14 · 30 · 45 · 66 Successful Days)
            </h2>
            <p className="typo-label">
              Each badge reflects cumulative successful days logged on this
              challenge. Reaching a milestone honors the days you showed up.
            </p>
          </div>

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
                  className={`p-4 rounded-2xl border space-y-2 ${
                    isUnlocked
                      ? 'bg-[#EAF7FF] border-[#78C6FF]'
                      : 'bg-[#F5FBFF] border-[#D6F0FF]'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs font-heading font-semibold">
                    <span
                      className={
                        isUnlocked ? 'text-[#167A70]' : 'text-[#829BAD]'
                      }
                    >
                      {isUnlocked ? '✓ Earned' : 'In Progress'}
                    </span>
                    <span className="text-[#58738A]">{m.subtitle}</span>
                  </div>
                  <h3 className="typo-card-heading">
                    {m.title}
                  </h3>
                  <p className="typo-label text-[#405D75]">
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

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
import {
  ExpandableSection,
  ResponsivePageShell,
} from '../components/layout/ResponsiveLayout.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import {
  ACHIEVEMENT_MILESTONES,
  evaluateCarvedUnitMilestones,
} from '../engine/progress-engine.ts';
import { CarvedMilestoneBadges } from '../components/mountain/CarvedMilestoneBadges.tsx';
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
      <ResponsivePageShell activeChallengeId={challengeId}>
        <div className="mtn-grid animate-pulse">
          <div className="mtn-col-full h-20 bg-[#D6F0FF] rounded-2xl" />
          <div className="mtn-col-full h-80 bg-[#EAF7FF] rounded-2xl border border-[#D6F0FF]" />
        </div>
      </ResponsivePageShell>
    );
  }

  if (error || !data) {
    return (
      <ResponsivePageShell activeChallengeId={challengeId}>
        <div className="mtn-grid">
          <div className="mtn-col-full mtn-card p-6 space-y-4">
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
        </div>
      </ResponsivePageShell>
    );
  }

  const { challenge, achievements, analytics } = data;

  return (
    <ResponsivePageShell activeChallengeId={challenge.id}>
      <div className="mtn-grid" data-testid="analytics-responsive-grid">
        <header className="mtn-col-full flex flex-wrap items-end justify-between gap-4 pb-6 border-b border-[#D6F0FF]">
          <div className="space-y-2">
            <div className="typo-label text-[#287FC0]">
              Mountain Telemetry & Streak Separation
            </div>
            <h1 className="typo-page-heading">
              {challenge.habit?.name} — Journey Analytics
            </h1>
            <p className="typo-body mtn-prose">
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
        </header>

        {/* 6-Metric Summary Grid with Large Plus Jakarta Sans Statistics */}
        <section
          aria-label="Analytics Key Metrics"
          className="mtn-col-full grid grid-cols-2 min-[680px]:grid-cols-3 min-[1120px]:grid-cols-6 gap-4"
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
            <div className="typo-label">Cumulative total</div>
          </div>

          <div className="mtn-card p-4 space-y-2">
            <div className="typo-label">Reported Setbacks</div>
            <div className="text-3xl font-extrabold text-[#17324D] font-stats">
              {analytics.relapseCount}
            </div>
            <div className="typo-label">+1 unit per event</div>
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
            <div className="typo-label">Consecutive daily goals</div>
          </div>

          <div className="mtn-card p-4 space-y-2">
            <div className="typo-label">Longest Success Streak</div>
            <div className="text-3xl font-extrabold text-[#167A70] font-stats">
              {analytics.longestSuccessStreak}d
            </div>
            <div className="typo-label">Personal best run</div>
          </div>
        </section>

        {/* Recharts Elevation Profile Over Time */}
        <section
          aria-label="Mountain Units Elevation Chart"
          className="mtn-col-full mtn-card p-4 min-[1120px]:p-6 space-y-4"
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

        {/* 11-Unit Carved Mountain Reward Badges */}
        <div className="mtn-col-full">
          {(() => {
            const carvedSummary = evaluateCarvedUnitMilestones({
              remainingUnits: challenge.remainingUnits,
              initialUnits: challenge.initialUnits,
              unlockedRecords: achievements,
            });
            return (
              <ExpandableSection
                title="Mountain Carving Reward Badges (Every 11 Units)"
                subtitle="Permanent alpine badges unlocked every 11 units carved down (11 · 22 · 33 · 44 · 55 · 66 units)"
                badge={`${carvedSummary.unlockedCount}/${carvedSummary.totalCount}`}
                testId="analytics-carved-reward-badges"
                defaultExpandedMobile={true}
              >
                <CarvedMilestoneBadges
                  remainingUnits={challenge.remainingUnits}
                  initialUnits={challenge.initialUnits}
                  achievements={achievements}
                />
              </ExpandableSection>
            );
          })()}
        </div>

        {/* Non-Punitive Achievement Badges */}
        <div className="mtn-col-full">
          <ExpandableSection
            title="Non-Punitive Milestone Badges (7 · 14 · 30 · 45 · 66 Successful Days)"
            subtitle="Each badge reflects cumulative successful days logged on this challenge"
            badge={`${ACHIEVEMENT_MILESTONES.filter(
              (m) =>
                achievements.some((a) => a.achievementType === m.type) ||
                (m.requiredSuccessfulDays !== undefined &&
                  challenge.successfulDays >= m.requiredSuccessfulDays) ||
                (m.requiresCompletion && challenge.remainingUnits === 0),
            ).length}/${ACHIEVEMENT_MILESTONES.length}`}
            defaultExpandedMobile={true}
          >
            <div className="grid grid-cols-1 min-[680px]:grid-cols-2 min-[1120px]:grid-cols-3 gap-4">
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
                    <h3 className="typo-card-heading">{m.title}</h3>
                    <p className="typo-label text-[#405D75]">
                      {m.measurementRule}
                    </p>
                  </div>
                );
              })}
            </div>
          </ExpandableSection>
        </div>
      </div>
    </ResponsivePageShell>
  );
};

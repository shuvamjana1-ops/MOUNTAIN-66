import React from 'react';
import {
  CARVED_UNIT_MILESTONE_STEP,
  evaluateCarvedUnitMilestones,
} from '../../engine/progress-engine.ts';
import { AchievementRecord } from '../../types/mountain.ts';

interface CarvedMilestoneBadgesProps {
  remainingUnits: number;
  initialUnits: number;
  achievements: AchievementRecord[];
  newlyUnlockedTypes?: string[];
  compactGrid?: boolean;
}

const StageEmblem: React.FC<{
  stageNumber: number;
  isUnlocked: boolean;
  isNextTarget: boolean;
}> = ({ stageNumber, isUnlocked, isNextTarget }) => {
  const strokeColor = isUnlocked
    ? '#167A70'
    : isNextTarget
      ? '#287FC0'
      : '#829BAD';
  const fillAccent = isUnlocked
    ? '#BCE7FF'
    : isNextTarget
      ? '#EAF7FF'
      : '#F5FBFF';

  switch (stageNumber) {
    case 1:
      // 11u: Foothill Trailblazer (Single snow peak + trail curve)
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 36 36"
          className="w-9 h-9 shrink-0"
          fill="none"
        >
          <rect
            x="2"
            y="2"
            width="32"
            height="32"
            rx="10"
            fill={fillAccent}
            stroke={strokeColor}
            strokeWidth="1.75"
          />
          <path
            d="M8 25L18 11L28 25H8Z"
            stroke={strokeColor}
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path
            d="M14.5 16L18 18.2L21.5 16"
            stroke={strokeColor}
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 2:
      // 22u: Ridgeway Sculptor (Twin carved ridges)
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 36 36"
          className="w-9 h-9 shrink-0"
          fill="none"
        >
          <rect
            x="2"
            y="2"
            width="32"
            height="32"
            rx="10"
            fill={fillAccent}
            stroke={strokeColor}
            strokeWidth="1.75"
          />
          <path
            d="M7 25L14.5 13L19.5 20L23.5 15L29 25H7Z"
            stroke={strokeColor}
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <line
            x1="10"
            y1="28"
            x2="26"
            y2="28"
            stroke={strokeColor}
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>
      );
    case 3:
      // 33u: Halfway Horizon (Mountain with rising alpine sun)
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 36 36"
          className="w-9 h-9 shrink-0"
          fill="none"
        >
          <rect
            x="2"
            y="2"
            width="32"
            height="32"
            rx="10"
            fill={fillAccent}
            stroke={strokeColor}
            strokeWidth="1.75"
          />
          <circle
            cx="18"
            cy="12"
            r="3.2"
            stroke={strokeColor}
            strokeWidth="1.6"
          />
          <path
            d="M7 25L15 16L20 21.5L23.5 18L29 25H7Z"
            stroke={strokeColor}
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 4:
      // 44u: Glacier Pass (Crystalline diamond & carved terrace)
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 36 36"
          className="w-9 h-9 shrink-0"
          fill="none"
        >
          <rect
            x="2"
            y="2"
            width="32"
            height="32"
            rx="10"
            fill={fillAccent}
            stroke={strokeColor}
            strokeWidth="1.75"
          />
          <path
            d="M18 8L27 18L18 28L9 18L18 8Z"
            stroke={strokeColor}
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path
            d="M13 18L18 14L23 18L18 22L13 18Z"
            fill={strokeColor}
            fillOpacity="0.2"
            stroke={strokeColor}
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 5:
      // 55u: Final Ascent (North star over low ridge)
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 36 36"
          className="w-9 h-9 shrink-0"
          fill="none"
        >
          <rect
            x="2"
            y="2"
            width="32"
            height="32"
            rx="10"
            fill={fillAccent}
            stroke={strokeColor}
            strokeWidth="1.75"
          />
          <path
            d="M18 8.5L19.8 13.7L25 15.5L19.8 17.3L18 22.5L16.2 17.3L11 15.5L16.2 13.7L18 8.5Z"
            stroke={strokeColor}
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
          <path
            d="M9 26.5C13 23.8 23 23.8 27 26.5"
            stroke={strokeColor}
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
      );
    default:
      // 66u: Alpine Valley Crown (Peaceful valley + summit crown)
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 36 36"
          className="w-9 h-9 shrink-0"
          fill="none"
        >
          <rect
            x="2"
            y="2"
            width="32"
            height="32"
            rx="10"
            fill={fillAccent}
            stroke={strokeColor}
            strokeWidth="1.75"
          />
          <path
            d="M9 22L11.5 13L18 17.5L24.5 13L27 22H9Z"
            stroke={strokeColor}
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path
            d="M10 26.5C14 25 22 25 26 26.5"
            stroke={strokeColor}
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
      );
  }
};

export const CarvedMilestoneBadges: React.FC<CarvedMilestoneBadgesProps> = ({
  remainingUnits,
  initialUnits,
  achievements,
  newlyUnlockedTypes = [],
  compactGrid = false,
}) => {
  const summary = evaluateCarvedUnitMilestones({
    remainingUnits,
    initialUnits,
    unlockedRecords: achievements,
  });

  const newlyUnlockedSet = new Set(newlyUnlockedTypes);

  return (
    <div className="space-y-4" data-testid="carved-milestone-badges">
      {/* Next 11-Unit Carving Checkpoint Progress Bar */}
      <div
        className="p-4 rounded-2xl bg-[#F5FBFF] border border-[#D6F0FF] space-y-2"
        data-testid="next-carved-badge-tracker"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="space-y-1">
            <div className="typo-label text-[#287FC0] font-semibold">
              {summary.nextBadge
                ? `Next Reward Badge · Stage ${summary.nextBadge.stageNumber} of ${summary.totalCount}`
                : 'All 6 Mountain Carving Rewards Earned'}
            </div>
            <div className="text-sm font-heading font-bold text-[#17324D]">
              {summary.nextBadge ? (
                <>
                  {summary.nextBadge.milestone.title}{' '}
                  <span className="font-stats font-semibold text-[#58738A]">
                    ({summary.nextBadge.requiredCarvedUnits}u carved)
                  </span>
                </>
              ) : (
                'Every 11-unit milestone on your 66-unit mountain is unlocked.'
              )}
            </div>
          </div>

          <div className="text-right font-stats">
            <div className="text-lg font-extrabold text-[#17324D]">
              {summary.netCarvedUnits}
              <span className="text-xs font-semibold text-[#58738A] ml-1">
                / {summary.initialUnits}u carved
              </span>
            </div>
            <div className="text-[11px] font-medium text-[#58738A]">
              {summary.nextBadge
                ? `${summary.unitsUntilNextBadge} ${summary.unitsUntilNextBadge === 1 ? 'unit' : 'units'} to unlock`
                : '6 / 6 badges complete'}
            </div>
          </div>
        </div>

        {/* 6-Stage Segmented Progress Track (11u per segment) */}
        <div
          className="grid grid-cols-6 gap-1.5 pt-1"
          role="progressbar"
          aria-label="11-unit carved milestone progress"
          aria-valuemin={0}
          aria-valuemax={summary.initialUnits}
          aria-valuenow={summary.netCarvedUnits}
        >
          {summary.badges.map((badge) => {
            const prevThreshold =
              badge.requiredCarvedUnits - CARVED_UNIT_MILESTONE_STEP;
            const segFill = badge.isUnlocked
              ? 100
              : Math.max(
                  0,
                  Math.min(
                    100,
                    Math.round(
                      ((summary.netCarvedUnits - prevThreshold) /
                        CARVED_UNIT_MILESTONE_STEP) *
                        100,
                    ),
                  ),
                );
            return (
              <div key={badge.milestone.type} className="space-y-1">
                <div className="h-2 rounded-full bg-[#EAF7FF] border border-[#D6F0FF] overflow-hidden">
                  <div
                    className={`h-full transition-all duration-300 ${
                      badge.isUnlocked ? 'bg-[#167A70]' : 'bg-[#78C6FF]'
                    }`}
                    style={{ width: `${segFill}%` }}
                  />
                </div>
                <div className="text-[10px] font-stats font-semibold text-center text-[#58738A]">
                  {badge.requiredCarvedUnits}u
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 6 Milestone Reward Badge Cards (11, 22, 33, 44, 55, 66 Units Carved) */}
      <div
        className={
          compactGrid
            ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4'
            : 'grid grid-cols-1 sm:grid-cols-2 min-[1120px]:grid-cols-3 gap-4'
        }
      >
        {summary.badges.map((badge) => {
          const isNextTarget =
            summary.nextBadge?.milestone.type === badge.milestone.type;
          const isJustUnlocked = newlyUnlockedSet.has(badge.milestone.type);

          return (
            <div
              key={badge.milestone.type}
              data-testid={`carved-badge-${badge.requiredCarvedUnits}`}
              data-unlocked={badge.isUnlocked ? 'true' : 'false'}
              className={`p-4 rounded-2xl border space-y-3 transition-all ${
                badge.isUnlocked
                  ? 'bg-[#EAF7FF] border-[#78C6FF] shadow-2xs'
                  : isNextTarget
                    ? 'bg-[#FFFFFF] border-[#9DD7FF]'
                    : 'bg-[#F5FBFF] border-[#D6F0FF]'
              } ${isJustUnlocked ? 'ring-2 ring-[#167A70]' : ''}`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3 min-w-0">
                  <StageEmblem
                    stageNumber={badge.stageNumber}
                    isUnlocked={badge.isUnlocked}
                    isNextTarget={isNextTarget}
                  />
                  <div className="min-w-0">
                    <div className="text-[11px] font-stats font-bold text-[#287FC0]">
                      Stage {badge.stageNumber} · {badge.requiredCarvedUnits}u
                      Carved
                    </div>
                    <h3 className="typo-card-heading truncate">
                      {badge.milestone.title}
                    </h3>
                  </div>
                </div>

                <span
                  className={`text-xs font-heading font-semibold whitespace-nowrap shrink-0 ${
                    badge.isUnlocked
                      ? 'text-[#167A70]'
                      : isNextTarget
                        ? 'text-[#287FC0]'
                        : 'text-[#829BAD]'
                  }`}
                >
                  {badge.isUnlocked
                    ? '✓ Unlocked'
                    : isNextTarget
                      ? 'Next Up'
                      : 'Locked'}
                </span>
              </div>

              <p className="text-xs text-[#405D75] leading-relaxed">
                {badge.milestone.measurementRule}
              </p>

              <div className="space-y-1.5 pt-1 border-t border-[#D6F0FF]">
                <div className="flex items-center justify-between text-[11px] font-stats">
                  <span className="text-[#58738A] font-medium">
                    Target: {badge.targetRemainingUnits}u left
                  </span>
                  <span
                    className={`font-bold ${
                      badge.isUnlocked ? 'text-[#167A70]' : 'text-[#17324D]'
                    }`}
                  >
                    {badge.progressUnits} / {badge.requiredCarvedUnits}u
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-[#FFFFFF] border border-[#D6F0FF] overflow-hidden">
                  <div
                    className={`h-full transition-all duration-300 ${
                      badge.isUnlocked ? 'bg-[#167A70]' : 'bg-[#78C6FF]'
                    }`}
                    style={{ width: `${badge.progressPercent}%` }}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

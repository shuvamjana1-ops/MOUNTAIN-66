import React from 'react';
import { computeTerrainProfile } from '../../engine/mountain-generator.ts';
import { calculateProgressMetrics } from '../../engine/progress-engine.ts';

interface MountainFallbackViewProps {
  seed: string;
  remainingUnits: number;
  initialUnits?: number;
  successfulDays: number;
  relapseCount: number;
  reason?: string;
  onRetryWebGL?: () => void;
}

export const MountainFallbackView: React.FC<MountainFallbackViewProps> = ({
  seed,
  remainingUnits,
  initialUnits = 66,
  successfulDays,
  relapseCount,
  reason,
  onRetryWebGL,
}) => {
  const profile = computeTerrainProfile(remainingUnits, initialUnits);
  const progress = calculateProgressMetrics(remainingUnits, initialUnits);

  // Deterministically generate SVG contour profile from seed + heightFactor
  const hScale = profile.heightFactor;
  const peakY = Math.round(215 - hScale * 145);
  const leftShoulderY = Math.round(225 - hScale * 105);
  const rightShoulderY = Math.round(225 - hScale * 115);

  return (
    <div
      data-testid="mountain-webgl-fallback"
      className="relative w-full h-full min-h-[380px] bg-[#FFFFFF] border border-[#D6F0FF] rounded-2xl overflow-hidden flex flex-col justify-between p-6 select-none shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-4 z-10">
        <div>
          <div className="typo-label text-[#287FC0]">
            Topographic Contour Fallback · Seed {seed.slice(0, 10)}
          </div>
          <h3 className="typo-card-heading mt-0.5">
            {profile.isCompletedValley
              ? 'Valley of Completion Reached (0 Units Remaining)'
              : `${remainingUnits} of ${initialUnits} Mountain Units Remaining`}
          </h3>
          {reason && (
            <p className="typo-label mt-1 max-w-xl">{reason}</p>
          )}
        </div>
        {onRetryWebGL && (
          <button
            type="button"
            onClick={onRetryWebGL}
            className="mtn-btn-primary px-4 py-2 rounded-xl whitespace-nowrap shrink-0 cursor-pointer"
          >
            Switch to 3D Terrain View
          </button>
        )}
      </div>

      {/* Deterministic SVG Mountain Silhouette that scales geometrically with remaining_units */}
      <div className="relative flex-1 flex items-center justify-center my-3">
        <svg
          viewBox="0 0 600 260"
          className="w-full h-full max-h-[260px]"
          role="img"
          aria-label={`Topographic visualization showing ${remainingUnits} mountain units remaining and ${progress.netProgressPercent}% net progress`}
        >
          <defs>
            <linearGradient id="skyGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#BCE7FF" />
              <stop offset="60%" stopColor="#D6F0FF" />
              <stop offset="100%" stopColor="#EAF7FF" />
            </linearGradient>
            <linearGradient id="mtnBody" x1="0" y1="0" x2="0" y2="1">
              <stop
                offset="0%"
                stopColor={profile.isCompletedValley ? '#329B6B' : '#FFFFFF'}
              />
              <stop offset="32%" stopColor="#6D879C" />
              <stop offset="72%" stopColor="#3B7A57" />
              <stop offset="100%" stopColor="#2A5E41" />
            </linearGradient>
          </defs>

          <rect width="600" height="260" rx="12" fill="url(#skyGrad)" />

          {/* Soft cloud silhouettes */}
          <ellipse cx="135" cy="52" rx="42" ry="14" fill="#FFFFFF" opacity="0.85" />
          <ellipse cx="160" cy="48" rx="30" ry="12" fill="#F5FBFF" opacity="0.9" />
          <ellipse cx="455" cy="64" rx="48" ry="15" fill="#FFFFFF" opacity="0.85" />

          {/* Horizon elevation grid lines */}
          {[60, 100, 140, 180, 220].map((yLine, idx) => (
            <g key={yLine}>
              <line
                x1="24"
                y1={yLine}
                x2="576"
                y2={yLine}
                stroke="#9DD7FF"
                strokeDasharray="4 4"
                strokeWidth="1"
              />
              <text
                x="30"
                y={yLine - 4}
                fill="#405D75"
                fontSize="11"
                fontFamily="Plus Jakarta Sans, sans-serif"
                fontWeight="600"
              >
                {Math.round((5 - idx) * 16.5)}u
              </text>
            </g>
          ))}

          {/* Distant ridge silhouette */}
          <path
            d={`M 20 235 L 140 ${Math.min(230, leftShoulderY + 25)} L 250 ${Math.min(
              230,
              peakY + 35,
            )} L 410 ${Math.min(230, rightShoulderY + 20)} L 580 235 Z`}
            fill="#9DD7FF"
            opacity="0.65"
          />

          {/* Primary mountain geometry scaled by remaining_units */}
          <path
            d={
              profile.isCompletedValley
                ? 'M 40 235 Q 160 195 300 222 Q 440 195 560 235 Z'
                : `M 45 235 L 175 ${leftShoulderY} L 230 ${
                    leftShoulderY + 14
                  } L 300 ${peakY} L 375 ${rightShoulderY + 12} L 430 ${rightShoulderY} L 555 235 Z`
            }
            fill="url(#mtnBody)"
            stroke="#58738A"
            strokeWidth="1.5"
          />

          {/* Ascent trail line */}
          {!profile.isCompletedValley && (
            <path
              d={`M 130 232 Q 240 ${Math.round(
                (232 + peakY) / 2,
              )} 300 ${peakY}`}
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="2.5"
              strokeDasharray="5 4"
            />
          )}

          {/* Summit marker */}
          <circle
            cx="300"
            cy={profile.isCompletedValley ? 220 : peakY}
            r="5.5"
            fill="#287FC0"
            stroke="#FFFFFF"
            strokeWidth="2"
          />
          <text
            x="312"
            y={(profile.isCompletedValley ? 220 : peakY) + 4}
            fill="#17324D"
            fontSize="11"
            fontFamily="Plus Jakarta Sans, sans-serif"
            fontWeight="700"
          >
            {profile.isCompletedValley
              ? 'Valley Floor (0u)'
              : `Peak (${remainingUnits}u · ${profile.peakElevation.toFixed(1)}m)`}
          </text>
        </svg>
      </div>

      {/* Bottom telemetry summary */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-[#D6F0FF] text-xs">
        <div>
          <span className="typo-label block">Remaining Units</span>
          <span className="text-[#17324D] font-stats text-base font-bold">
            {remainingUnits} / {initialUnits}
          </span>
        </div>
        <div>
          <span className="typo-label block">Net Progress</span>
          <span className="text-[#167A70] font-stats text-base font-bold">
            {progress.netProgressPercent}%
          </span>
        </div>
        <div>
          <span className="typo-label block">Successful Days</span>
          <span className="text-[#17324D] font-stats text-base font-bold">
            {successfulDays}
          </span>
        </div>
        <div>
          <span className="typo-label block">Setbacks Logged</span>
          <span className="text-[#58738A] font-stats text-base font-bold">
            {relapseCount}
          </span>
        </div>
      </div>
    </div>
  );
};

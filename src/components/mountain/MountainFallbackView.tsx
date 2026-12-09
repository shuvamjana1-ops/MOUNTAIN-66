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
      className="relative w-full h-full min-h-[380px] bg-[#0B121B] border border-slate-800/80 rounded-xl overflow-hidden flex flex-col justify-between p-6 select-none"
    >
      <div className="flex flex-wrap items-center justify-between gap-4 z-10">
        <div>
          <div className="text-xs font-medium text-emerald-400 tracking-wide">
            Topographic Contour Fallback · Seed {seed.slice(0, 10)}
          </div>
          <h3 className="text-lg font-semibold text-slate-100 mt-0.5">
            {profile.isCompletedValley
              ? 'Valley of Completion Reached (0 Units Remaining)'
              : `${remainingUnits} of ${initialUnits} Mountain Units Remaining`}
          </h3>
          {reason && (
            <p className="text-xs text-slate-400 mt-1 max-w-xl">{reason}</p>
          )}
        </div>
        {onRetryWebGL && (
          <button
            type="button"
            onClick={onRetryWebGL}
            className="px-3.5 py-2 text-xs font-medium text-slate-200 bg-slate-800/90 hover:bg-slate-700 border border-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Switch to 3D Terrain View
          </button>
        )}
      </div>

      {/* Deterministic SVG Mountain Silhouette that scales geometrically with remaining_units */}
      <div className="relative flex-1 flex items-center justify-center my-2">
        <svg
          viewBox="0 0 600 260"
          className="w-full h-full max-h-[260px]"
          role="img"
          aria-label={`Topographic visualization showing ${remainingUnits} mountain units remaining and ${progress.netProgressPercent}% net progress`}
        >
          <defs>
            <linearGradient id="skyGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0D1622" />
              <stop offset="100%" stopColor="#162432" />
            </linearGradient>
            <linearGradient id="mtnBody" x1="0" y1="0" x2="0" y2="1">
              <stop
                offset="0%"
                stopColor={profile.isCompletedValley ? '#34D399' : '#E2E8F0'}
              />
              <stop offset="35%" stopColor="#475569" />
              <stop offset="100%" stopColor="#1E293B" />
            </linearGradient>
          </defs>

          <rect width="600" height="260" rx="8" fill="url(#skyGrad)" />

          {/* Horizon elevation grid lines */}
          {[60, 100, 140, 180, 220].map((yLine, idx) => (
            <g key={yLine}>
              <line
                x1="24"
                y1={yLine}
                x2="576"
                y2={yLine}
                stroke="#1E293B"
                strokeDasharray="4 4"
                strokeWidth="1"
              />
              <text
                x="30"
                y={yLine - 4}
                fill="#64748B"
                fontSize="10"
                fontFamily="monospace"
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
            fill="#152230"
            opacity="0.85"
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
            stroke="#64748B"
            strokeWidth="1.5"
          />

          {/* Ascent trail line */}
          {!profile.isCompletedValley && (
            <path
              d={`M 130 232 Q 240 ${Math.round(
                (232 + peakY) / 2,
              )} 300 ${peakY}`}
              fill="none"
              stroke="#F59E0B"
              strokeWidth="2"
              strokeDasharray="5 4"
            />
          )}

          {/* Summit marker */}
          <circle
            cx="300"
            cy={profile.isCompletedValley ? 220 : peakY}
            r="5"
            fill="#F59E0B"
          />
          <text
            x="312"
            y={(profile.isCompletedValley ? 220 : peakY) + 4}
            fill="#F8FAFC"
            fontSize="11"
            fontFamily="monospace"
          >
            {profile.isCompletedValley
              ? 'Valley Floor (0u)'
              : `Peak (${remainingUnits}u · ${profile.peakElevation.toFixed(1)}m)`}
          </text>
        </svg>
      </div>

      {/* Bottom telemetry summary */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-slate-800/80 text-xs">
        <div>
          <span className="text-slate-400 block">Remaining Units</span>
          <span className="text-slate-100 font-mono text-sm font-semibold tabular-nums">
            {remainingUnits} / {initialUnits}
          </span>
        </div>
        <div>
          <span className="text-slate-400 block">Net Progress</span>
          <span className="text-emerald-400 font-mono text-sm font-semibold tabular-nums">
            {progress.netProgressPercent}%
          </span>
        </div>
        <div>
          <span className="text-slate-400 block">Successful Days</span>
          <span className="text-slate-100 font-mono text-sm font-semibold tabular-nums">
            {successfulDays}
          </span>
        </div>
        <div>
          <span className="text-slate-400 block">Setbacks Logged</span>
          <span className="text-amber-400 font-mono text-sm font-semibold tabular-nums">
            {relapseCount}
          </span>
        </div>
      </div>
    </div>
  );
};

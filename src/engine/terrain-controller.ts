/**
 * Terrain Controller (`terrain-controller.ts`)
 *
 * Manages smooth, frame-rate-independent damping and vertex interpolation
 * when transitioning between mountain states after server-confirmed check-ins,
 * while respecting `prefers-reduced-motion` and adaptive device quality.
 */

import {
  computeTerrainProfile,
  GeneratedTerrainData,
  generateTerrainGeometryData,
  TerrainProfile,
} from './mountain-generator.ts';

export type QualityTier = 'low' | 'medium' | 'high';

export interface TerrainQualityConfig {
  tier: QualityTier;
  segments: number;
  pixelRatioCap: number;
  enableParticles: boolean;
  enableShadows: boolean;
}

export function getTerrainQualityConfig(
  tier: QualityTier,
  isSoftwareGl = false,
): TerrainQualityConfig {
  if (isSoftwareGl || tier === 'low') {
    return {
      tier: 'low',
      segments: 48,
      pixelRatioCap: 1.0,
      enableParticles: false,
      enableShadows: false,
    };
  }
  if (tier === 'medium') {
    return {
      tier: 'medium',
      segments: 68,
      pixelRatioCap: 1.5,
      enableParticles: true,
      enableShadows: true,
    };
  }
  return {
    tier: 'high',
    segments: 88,
    pixelRatioCap: 2.0,
    enableParticles: true,
    enableShadows: true,
  };
}

/**
 * Frame-rate independent exponential damping (`THREE.MathUtils.damp` equivalent).
 */
export function dampValue(
  current: number,
  target: number,
  lambda: number,
  deltaSeconds: number,
): number {
  const safeDelta = Math.max(0.001, Math.min(0.25, deltaSeconds));
  return current + (target - current) * (1 - Math.exp(-lambda * safeDelta));
}

/**
 * Interpolates two position/color Float32Arrays in place for smooth morphing
 * when the mountain loses or gains a unit after server confirmation.
 */
export function interpolateTerrainBuffers(params: {
  sourcePositions: Float32Array;
  targetPositions: Float32Array;
  outPositions: Float32Array;
  sourceColors: Float32Array;
  targetColors: Float32Array;
  outColors: Float32Array;
  alpha: number;
}): void {
  const {
    sourcePositions,
    targetPositions,
    outPositions,
    sourceColors,
    targetColors,
    outColors,
    alpha,
  } = params;

  const t = Math.max(0, Math.min(1, alpha));
  // Smoothstep easing
  const eased = t * t * (3 - 2 * t);
  const len = outPositions.length;

  for (let i = 0; i < len; i++) {
    outPositions[i] =
      sourcePositions[i] + (targetPositions[i] - sourcePositions[i]) * eased;
    outColors[i] =
      sourceColors[i] + (targetColors[i] - sourceColors[i]) * eased;
  }
}

export class TerrainTransitionController {
  private seed: string;
  private initialUnits: number;
  private segments: number;
  private currentUnits: number;
  private targetUnits: number;
  private transitionProgress = 1;
  private sourceData: GeneratedTerrainData;
  private targetData: GeneratedTerrainData;

  constructor(params: {
    seed: string;
    remainingUnits: number;
    initialUnits?: number;
    segments?: number;
  }) {
    this.seed = params.seed;
    this.initialUnits = params.initialUnits ?? 66;
    this.segments = params.segments ?? 68;
    this.currentUnits = params.remainingUnits;
    this.targetUnits = params.remainingUnits;

    this.sourceData = generateTerrainGeometryData({
      seed: this.seed,
      remainingUnits: this.currentUnits,
      initialUnits: this.initialUnits,
      segments: this.segments,
    });
    this.targetData = this.sourceData;
  }

  public getProfile(): TerrainProfile {
    return computeTerrainProfile(this.targetUnits, this.initialUnits);
  }

  public getCurrentData(): GeneratedTerrainData {
    return this.targetData;
  }

  public isAnimating(): boolean {
    return this.transitionProgress < 0.999;
  }

  /**
   * Triggers a terrain transition after server confirmation of a check-in.
   */
  public setTargetRemainingUnits(
    nextUnits: number,
    prefersReducedMotion = false,
  ): GeneratedTerrainData {
    if (nextUnits === this.targetUnits && this.transitionProgress >= 1) {
      return this.targetData;
    }

    this.sourceData = this.targetData;
    this.currentUnits = this.targetUnits;
    this.targetUnits = Math.max(0, nextUnits);

    this.targetData = generateTerrainGeometryData({
      seed: this.seed,
      remainingUnits: this.targetUnits,
      initialUnits: this.initialUnits,
      segments: this.segments,
    });

    this.transitionProgress = prefersReducedMotion ? 1 : 0;
    return this.targetData;
  }

  /**
   * Advances the terrain morph transition by `deltaSeconds` and writes into the provided buffers.
   * Returns true if the buffers were updated and need a GPU upload.
   */
  public stepTransition(
    deltaSeconds: number,
    outPositions: Float32Array,
    outColors: Float32Array,
  ): boolean {
    if (this.transitionProgress >= 1) {
      return false;
    }

    this.transitionProgress = Math.min(
      1,
      this.transitionProgress + deltaSeconds * 1.45,
    );

    interpolateTerrainBuffers({
      sourcePositions: this.sourceData.positions,
      targetPositions: this.targetData.positions,
      outPositions,
      sourceColors: this.sourceData.colors,
      targetColors: this.targetData.colors,
      outColors,
      alpha: this.transitionProgress,
    });

    return true;
  }
}

/**
 * Deterministic Procedural 3D Mountain Generator (`mountain-generator.ts`)
 *
 * Generates reproducible 3D terrain heightfields, vertex colors, ridge profiles,
 * and grounded prop coordinates from a challenge's stored `terrain_seed` and
 * current `remaining_units`.
 */

export interface TerrainProfile {
  remainingUnits: number;
  initialUnits: number;
  /** Normalized height factor: 1.0 at 66 units, >1.0 if >66 units, 0.08 at 0 units (valley floor) */
  heightFactor: number;
  /** Peak elevation in world units */
  peakElevation: number;
  /** Ridge sharpness / ruggedness factor */
  ruggedness: number;
  /** Snow-line threshold in world units */
  snowLineY: number;
  /** True when remaining_units === 0 (peaceful valley state) */
  isCompletedValley: boolean;
  /** Sun warmth blend factor (0 = crisp alpine morning, 1 = golden valley sunrise) */
  sunriseWarmth: number;
}

export interface PropPlacement {
  x: number;
  y: number;
  z: number;
  scale: number;
  rotationY: number;
  tint: number;
}

export interface GeneratedTerrainData {
  gridSize: number;
  segments: number;
  positions: Float32Array;
  colors: Float32Array;
  normals: Float32Array;
  indices: Uint32Array;
  maxMeasuredHeight: number;
  summitPosition: [number, number, number];
  trees: PropPlacement[];
  boulders: PropPlacement[];
  trailWaypoints: Array<[number, number, number]>;
}

/**
 * Hashes an arbitrary string seed into a deterministic 32-bit unsigned integer.
 */
export function hashSeedToUint32(seed: string): number {
  let h = 2166136261 >>> 0;
  const normalized = seed && seed.length > 0 ? seed : 'MOUNTAIN-66-DEFAULT';
  for (let i = 0; i < normalized.length; i++) {
    h ^= normalized.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Mulberry32 deterministic PRNG returning values in [0, 1).
 */
export function createSeededRng(seedStr: string): () => number {
  let a = hashSeedToUint32(seedStr);
  return function nextRandom(): number {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Deterministic 2D value/gradient noise with permutation table derived from seed.
 */
export class SeededNoise2D {
  private perm: Uint8Array;

  constructor(seedStr: string) {
    const rng = createSeededRng(seedStr);
    const p = new Uint8Array(256);
    for (let i = 0; i < 256; i++) p[i] = i;
    for (let i = 255; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = p[i];
      p[i] = p[j];
      p[j] = tmp;
    }
    this.perm = new Uint8Array(512);
    for (let i = 0; i < 512; i++) {
      this.perm[i] = p[i & 255];
    }
  }

  private fade(t: number): number {
    return t * t * t * (t * (t * 6 - 15) + 10);
  }

  private lerp(a: number, b: number, t: number): number {
    return a + t * (b - a);
  }

  private grad(hash: number, x: number, y: number): number {
    const h = hash & 7;
    const u = h < 4 ? x : y;
    const v = h < 4 ? y : x;
    return ((h & 1) !== 0 ? -u : u) + ((h & 2) !== 0 ? -2.0 * v : 2.0 * v);
  }

  public noise2D(x: number, y: number): number {
    const X = Math.floor(x) & 255;
    const Y = Math.floor(y) & 255;
    const xf = x - Math.floor(x);
    const yf = y - Math.floor(y);
    const u = this.fade(xf);
    const v = this.fade(yf);

    const aa = this.perm[this.perm[X] + Y];
    const ab = this.perm[this.perm[X] + Y + 1];
    const ba = this.perm[this.perm[X + 1] + Y];
    const bb = this.perm[this.perm[X + 1] + Y + 1];

    const x1 = this.lerp(this.grad(aa, xf, yf), this.grad(ba, xf - 1, yf), u);
    const x2 = this.lerp(this.grad(ab, xf, yf - 1), this.grad(bb, xf - 1, yf - 1), u);

    return this.lerp(x1, x2, v) * 0.5;
  }

  /**
   * Ridged multi-fractal FBM noise for authentic alpine ridges.
   */
  public ridgedFbm(x: number, y: number, octaves = 4): number {
    let sum = 0;
    let freq = 1.0;
    let amp = 0.55;
    let weight = 1.0;

    for (let i = 0; i < octaves; i++) {
      let n = 1.0 - Math.abs(this.noise2D(x * freq, y * freq));
      n = n * n * weight;
      weight = Math.max(0.2, Math.min(1.0, n * 1.8));
      sum += n * amp;
      freq *= 2.12;
      amp *= 0.48;
    }
    return sum;
  }
}

/**
 * Maps remaining_units monotonically to terrain height and biome parameters.
 * - At 66 units: heightFactor = 1.0, peakElevation ≈ 10.2
 * - Above 66 units (after relapses): heightFactor scales smoothly up to 1.38
 * - Below 66 units: heightFactor decreases monotonically as units are carved away
 * - At 0 units: transitions into a peaceful valley landscape (never zero-scale invalid geometry)
 */
export function computeTerrainProfile(
  remainingUnits: number,
  initialUnits = 66,
): TerrainProfile {
  const safeInitial = initialUnits > 0 ? initialUnits : 66;
  const clampedUnits = Math.max(0, remainingUnits);
  const isCompletedValley = clampedUnits === 0;

  const ratio = clampedUnits / safeInitial;

  // Monotonic height factor: never collapses to 0.0 so geometry stays valid.
  // At 0 units, heightFactor is 0.14 (serene valley hills).
  // At 1 unit, heightFactor is 0.20.
  // At 66 units, heightFactor is 1.00.
  // At 75 units, heightFactor is ~1.12.
  let heightFactor: number;
  if (isCompletedValley) {
    heightFactor = 0.14;
  } else if (ratio <= 1) {
    heightFactor = 0.18 + Math.pow(ratio, 0.88) * 0.82;
  } else {
    heightFactor = 1.0 + Math.min(0.45, (ratio - 1.0) * 0.75);
  }

  const peakElevation = Number((heightFactor * 10.4).toFixed(3));
  const ruggedness = isCompletedValley
    ? 0.25
    : Number((0.35 + Math.min(1.3, ratio) * 0.65).toFixed(3));
  const snowLineY = isCompletedValley
    ? 99
    : Number(Math.max(3.6, 7.2 - Math.max(0, ratio - 0.6) * 2.4).toFixed(3));
  const sunriseWarmth = Number(Math.max(0, Math.min(1, 1 - ratio * 0.85)).toFixed(3));

  return {
    remainingUnits: clampedUnits,
    initialUnits: safeInitial,
    heightFactor: Number(heightFactor.toFixed(4)),
    peakElevation,
    ruggedness,
    snowLineY,
    isCompletedValley,
    sunriseWarmth,
  };
}

/**
 * Evaluates terrain elevation at world coordinates (x, z) for a given seed and profile.
 */
export function evaluateMountainHeightAt(
  x: number,
  z: number,
  noise: SeededNoise2D,
  seedOffsets: { ox: number; oz: number; ridgeAngle: number },
  profile: TerrainProfile,
  worldRadius = 16,
): number {
  const dist = Math.sqrt(x * x + z * z);
  const normDist = Math.min(1.25, dist / worldRadius);

  // Rotate coordinates by seed's primary ridge angle
  const cosA = Math.cos(seedOffsets.ridgeAngle);
  const sinA = Math.sin(seedOffsets.ridgeAngle);
  const rx = x * cosA - z * sinA;
  const rz = x * sinA + z * cosA;

  const ridgeN = noise.ridgedFbm(
    (rx + seedOffsets.ox) * 0.14,
    (rz + seedOffsets.oz) * 0.14,
    4,
  );
  const detailN = noise.noise2D(
    (x - seedOffsets.ox) * 0.35,
    (z + seedOffsets.oz) * 0.35,
  );

  // Anisotropic ridge spine so each seeded mountain has a recognizable silhouette
  const spineFactor = Math.exp(-Math.pow(rz / (worldRadius * 0.55), 2) * 1.35);
  const radialFalloff = Math.max(0, 1 - Math.pow(normDist, 1.65));

  if (profile.isCompletedValley) {
    // At 0 units, carve a peaceful central valley meadow ringed by gentle rolling foothills
    const ringHill =
      Math.sin(Math.min(1, normDist) * Math.PI) *
      (1.1 + ridgeN * 1.15) *
      Math.max(0, 1 - Math.max(0, normDist - 0.85) * 3);
    const centerBasin = Math.max(0, 0.35 - normDist) * 0.6;
    return Math.max(0.05, ringHill - centerBasin + detailN * 0.18);
  }

  // Central mountain cone + secondary twin shoulder + ridged FBM erosion
  const coreCone = Math.pow(radialFalloff, 1.38) * (0.68 + 0.32 * spineFactor);
  const ridgeDisplacement =
    ridgeN * (0.45 + 0.55 * radialFalloff) * profile.ruggedness;
  const microRelief = detailN * 0.35 * radialFalloff;

  // Perimeter foothills so outdoor terrain fades gracefully into horizon fog
  const outerFoothills =
    normDist > 0.65
      ? Math.max(0, 1 - (normDist - 0.65) * 1.7) * ridgeN * 1.35
      : 0;

  const rawHeight =
    (coreCone * 0.72 + ridgeDisplacement * 0.42 + microRelief * 0.15) *
      profile.peakElevation +
    outerFoothills;

  return Math.max(0.04, rawHeight);
}

/**
 * Generates full BufferGeometry vertex arrays and grounded prop placements.
 */
export function generateTerrainGeometryData(params: {
  seed: string;
  remainingUnits: number;
  initialUnits?: number;
  segments?: number;
  gridSize?: number;
}): GeneratedTerrainData {
  const {
    seed,
    remainingUnits,
    initialUnits = 66,
    segments = 72,
    gridSize = 34,
  } = params;

  const profile = computeTerrainProfile(remainingUnits, initialUnits);
  const noise = new SeededNoise2D(seed);
  const rng = createSeededRng(`${seed}-layout`);

  const seedOffsets = {
    ox: (rng() - 0.5) * 120,
    oz: (rng() - 0.5) * 120,
    ridgeAngle: rng() * Math.PI * 2,
  };

  const vertsPerRow = segments + 1;
  const vertexCount = vertsPerRow * vertsPerRow;
  const positions = new Float32Array(vertexCount * 3);
  const colors = new Float32Array(vertexCount * 3);
  const normals = new Float32Array(vertexCount * 3);

  const halfSize = gridSize / 2;
  const worldRadius = halfSize * 0.92;

  let maxMeasuredHeight = 0;
  let summitPosition: [number, number, number] = [0, 0, 0];

  for (let iz = 0; iz <= segments; iz++) {
    const v = iz / segments;
    const z = (v - 0.5) * gridSize;

    for (let ix = 0; ix <= segments; ix++) {
      const u = ix / segments;
      const x = (u - 0.5) * gridSize;
      const idx = (iz * vertsPerRow + ix) * 3;

      const y = evaluateMountainHeightAt(
        x,
        z,
        noise,
        seedOffsets,
        profile,
        worldRadius,
      );

      positions[idx] = x;
      positions[idx + 1] = y;
      positions[idx + 2] = z;

      if (y > maxMeasuredHeight) {
        maxMeasuredHeight = y;
        summitPosition = [x, y, z];
      }
    }
  }

  // Build triangle index buffer
  const quadCount = segments * segments;
  const indices = new Uint32Array(quadCount * 6);
  let ptr = 0;
  for (let iz = 0; iz < segments; iz++) {
    for (let ix = 0; ix < segments; ix++) {
      const a = iz * vertsPerRow + ix;
      const b = iz * vertsPerRow + ix + 1;
      const c = (iz + 1) * vertsPerRow + ix;
      const d = (iz + 1) * vertsPerRow + ix + 1;

      indices[ptr++] = a;
      indices[ptr++] = c;
      indices[ptr++] = b;

      indices[ptr++] = b;
      indices[ptr++] = c;
      indices[ptr++] = d;
    }
  }

  // Compute vertex normals for accurate lighting and slope-based biome coloring
  for (let i = 0; i < indices.length; i += 3) {
    const ia = indices[i] * 3;
    const ib = indices[i + 1] * 3;
    const ic = indices[i + 2] * 3;

    const ax = positions[ia],
      ay = positions[ia + 1],
      az = positions[ia + 2];
    const bx = positions[ib],
      by = positions[ib + 1],
      bz = positions[ib + 2];
    const cx = positions[ic],
      cy = positions[ic + 1],
      cz = positions[ic + 2];

    const abx = bx - ax,
      aby = by - ay,
      abz = bz - az;
    const acx = cx - ax,
      acy = cy - ay,
      acz = cz - az;

    const nx = aby * acz - abz * acy;
    const ny = abz * acx - abx * acz;
    const nz = abx * acy - aby * acx;

    normals[ia] += nx;
    normals[ia + 1] += ny;
    normals[ia + 2] += nz;

    normals[ib] += nx;
    normals[ib + 1] += ny;
    normals[ib + 2] += nz;

    normals[ic] += nx;
    normals[ic + 1] += ny;
    normals[ic + 2] += nz;
  }

  for (let i = 0; i < vertexCount; i++) {
    const idx = i * 3;
    const nx = normals[idx];
    const ny = normals[idx + 1];
    const nz = normals[idx + 2];
    const len = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
    normals[idx] = nx / len;
    normals[idx + 1] = ny / len;
    normals[idx + 2] = nz / len;

    const y = positions[idx + 1];
    const slope = 1 - Math.max(0, Math.min(1, normals[idx + 1])); // 0 = flat, 1 = vertical cliff

    // Biome palette (natural green alpine forest -> slate/granite cliffs with subtle blue sky reflection -> crisp snow peaks)
    let r = 0.19;
    let g = 0.44;
    let b = 0.28;

    if (profile.isCompletedValley) {
      // Peaceful sunlit alpine green valley meadow
      const meadowBlend = Math.min(1, y / 2.2);
      r = 0.22 + meadowBlend * 0.16;
      g = 0.52 + meadowBlend * 0.16;
      b = 0.31 + meadowBlend * 0.11;
    } else if (y >= profile.snowLineY && slope < 0.54) {
      // Crisp glacial snow cap with subtle ice-blue sky reflection (#F5FBFF / #EAF7FF)
      const snowBlend = Math.min(1, (y - profile.snowLineY) / 2.2);
      r = 0.88 + snowBlend * 0.09;
      g = 0.94 + snowBlend * 0.05;
      b = 0.98 + snowBlend * 0.02;
    } else if (y > 2.25 || slope > 0.36) {
      // Natural alpine granite and slate cliff faces with cool sky-blue ambient tint
      const rockBlend = Math.min(1, (y - 1.5) / 6.5);
      r = 0.35 + rockBlend * 0.22;
      g = 0.42 + rockBlend * 0.23;
      b = 0.49 + rockBlend * 0.25;
    } else {
      // Lush natural green alpine forest & moss foothills
      const forestBlend = Math.min(1, y / 2.25);
      r = 0.17 + forestBlend * 0.12;
      g = 0.42 + forestBlend * 0.14;
      b = 0.25 + forestBlend * 0.10;
    }

    colors[idx] = r;
    colors[idx + 1] = g;
    colors[idx + 2] = b;
  }

  // Generate deterministic grounded pine trees & boulders around foothills
  const trees: PropPlacement[] = [];
  const boulders: PropPlacement[] = [];

  for (let i = 0; i < 68; i++) {
    const angle = rng() * Math.PI * 2;
    const radius = 5.2 + rng() * (worldRadius - 5.8);
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    const y = evaluateMountainHeightAt(
      x,
      z,
      noise,
      seedOffsets,
      profile,
      worldRadius,
    );

    if (y < profile.snowLineY - 0.8 && y < 4.2) {
      trees.push({
        x,
        y,
        z,
        scale: 0.78 + rng() * 0.45,
        rotationY: rng() * Math.PI * 2,
        tint: 0.85 + rng() * 0.3,
      });
    } else if (boulders.length < 36) {
      boulders.push({
        x,
        y,
        z,
        scale: 0.7 + rng() * 0.65,
        rotationY: rng() * Math.PI * 2,
        tint: 0.85 + rng() * 0.3,
      });
    }
  }

  // Ensure boulders exist even on lower mountains
  while (boulders.length < 24) {
    const angle = rng() * Math.PI * 2;
    const radius = 3.5 + rng() * (worldRadius - 4.5);
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    const y = evaluateMountainHeightAt(
      x,
      z,
      noise,
      seedOffsets,
      profile,
      worldRadius,
    );
    boulders.push({
      x,
      y,
      z,
      scale: 0.65 + rng() * 0.6,
      rotationY: rng() * Math.PI * 2,
      tint: 0.88 + rng() * 0.24,
    });
  }

  // Compute winding ascent trail waypoints from base camp to summit
  const trailWaypoints: Array<[number, number, number]> = [];
  const trailSteps = 18;
  for (let s = 0; s <= trailSteps; s++) {
    const t = s / trailSteps;
    const spiralAngle = seedOffsets.ridgeAngle + t * Math.PI * 1.65;
    const rad = (1 - t) * (worldRadius * 0.72);
    const tx = summitPosition[0] * t + Math.cos(spiralAngle) * rad;
    const tz = summitPosition[2] * t + Math.sin(spiralAngle) * rad;
    const ty = evaluateMountainHeightAt(
      tx,
      tz,
      noise,
      seedOffsets,
      profile,
      worldRadius,
    );
    trailWaypoints.push([tx, ty + 0.06, tz]);
  }

  return {
    gridSize,
    segments,
    positions,
    colors,
    normals,
    indices,
    maxMeasuredHeight: Number(maxMeasuredHeight.toFixed(3)),
    summitPosition,
    trees,
    boulders,
    trailWaypoints,
  };
}

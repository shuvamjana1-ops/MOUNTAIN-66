import {
  AchievementMilestoneDefinition,
  ChallengeAnalyticsSummary,
  ChallengeStatus,
  CheckinResult,
  DailyCheckinRecord,
} from '../types/mountain.ts';
import {
  addDaysToLocalDate,
  calculateChallengeDayNumber,
  compareLocalDates,
  isFutureLocalDate,
  isValidLocalDateFormat,
  listLocalDatesBetween,
} from '../lib/dates/timezone.ts';

export const INITIAL_MOUNTAIN_UNITS = 66;

export const ACHIEVEMENT_MILESTONES: AchievementMilestoneDefinition[] = [
  {
    type: 'milestone_7',
    requiredSuccessfulDays: 7,
    title: 'First Foothills (7 Days)',
    subtitle: '7 total successful check-ins recorded',
    measurementRule:
      'Awarded upon reaching 7 cumulative successful daily check-ins. Historical successes are never revoked after a setback.',
  },
  {
    type: 'milestone_14',
    requiredSuccessfulDays: 14,
    title: 'Timberline Trail (14 Days)',
    subtitle: '14 total successful check-ins recorded',
    measurementRule:
      'Awarded upon reaching 14 cumulative successful daily check-ins across your journey.',
  },
  {
    type: 'milestone_30',
    requiredSuccessfulDays: 30,
    title: 'Alpine Ridge (30 Days)',
    subtitle: '30 total successful check-ins recorded',
    measurementRule:
      'Awarded upon reaching 30 cumulative successful daily check-ins. Measures cumulative effort, not an unbroken streak.',
  },
  {
    type: 'milestone_45',
    requiredSuccessfulDays: 45,
    title: 'High Pass (45 Days)',
    subtitle: '45 total successful check-ins recorded',
    measurementRule:
      'Awarded upon reaching 45 cumulative successful daily check-ins on this challenge.',
  },
  {
    type: 'milestone_66',
    requiredSuccessfulDays: 66,
    title: 'Sixty-Six Steps (66 Days)',
    subtitle: '66 total successful check-ins recorded',
    measurementRule:
      'Awarded upon recording 66 cumulative successful days. Note: 66 days is a motivational milestone, not a guarantee of permanent habit change.',
  },
  {
    type: 'summit_reached',
    requiresCompletion: true,
    title: 'Valley of Completion (0 Units Left)',
    subtitle: 'All 66 mountain units carved down to zero',
    measurementRule:
      'Awarded when remaining mountain units reach 0, transforming the peak into a peaceful alpine valley.',
  },
];

export const CARVED_UNIT_MILESTONE_STEP = 11;

export const CARVED_UNIT_MILESTONES: AchievementMilestoneDefinition[] = [
  {
    type: 'carved_11',
    requiredCarvedUnits: 11,
    stageNumber: 1,
    targetRemainingUnits: 55,
    title: 'Foothill Trailblazer',
    subtitle: '11 Units Carved · 55u Remaining',
    measurementRule:
      'Unlocked when you carve 11 units down from your 66-unit mountain (reaching 55 remaining units). Permanently kept once earned.',
  },
  {
    type: 'carved_22',
    requiredCarvedUnits: 22,
    stageNumber: 2,
    targetRemainingUnits: 44,
    title: 'Ridgeway Sculptor',
    subtitle: '22 Units Carved · 44u Remaining',
    measurementRule:
      'Unlocked when you carve 22 units down from your 66-unit mountain (one-third of the peak cleared).',
  },
  {
    type: 'carved_33',
    requiredCarvedUnits: 33,
    stageNumber: 3,
    targetRemainingUnits: 33,
    title: 'Halfway Horizon',
    subtitle: '33 Units Carved · 33u Remaining',
    measurementRule:
      'Unlocked at the exact midpoint of your 66-unit mountain journey (33 units carved down).',
  },
  {
    type: 'carved_44',
    requiredCarvedUnits: 44,
    stageNumber: 4,
    targetRemainingUnits: 22,
    title: 'Glacier Pass',
    subtitle: '44 Units Carved · 22u Remaining',
    measurementRule:
      'Unlocked when two-thirds of your mountain is carved away (44 units down, 22 remaining).',
  },
  {
    type: 'carved_55',
    requiredCarvedUnits: 55,
    stageNumber: 5,
    targetRemainingUnits: 11,
    title: 'Final Ascent',
    subtitle: '55 Units Carved · 11u Remaining',
    measurementRule:
      'Unlocked with only 11 units left before the alpine valley (55 units carved down).',
  },
  {
    type: 'carved_66',
    requiredCarvedUnits: 66,
    stageNumber: 6,
    targetRemainingUnits: 0,
    requiresCompletion: true,
    title: 'Alpine Valley Crown',
    subtitle: '66 Units Carved · 0u Remaining',
    measurementRule:
      'Unlocked when all 66 mountain units are carved down to 0, completing your mountain transformation.',
  },
];

export interface ChallengeCoreState {
  initialUnits: number;
  remainingUnits: number;
  successfulDays: number;
  relapseCount: number;
  status: ChallengeStatus;
  completedAt: string | null;
}

export function createInitialChallengeState(): ChallengeCoreState {
  return {
    initialUnits: INITIAL_MOUNTAIN_UNITS,
    remainingUnits: INITIAL_MOUNTAIN_UNITS,
    successfulDays: 0,
    relapseCount: 0,
    status: 'active',
    completedAt: null,
  };
}

/**
 * Derives authoritative units_delta on the server/engine from result.
 * Never trusts client-provided delta values.
 */
export function deriveUnitsDelta(result: CheckinResult): -1 | 1 {
  if (result === 'success') return -1;
  if (result === 'relapse') return 1;
  throw new Error(`Invalid check-in result: ${String(result)}`);
}

/**
 * Pure domain transition for applying a verified daily check-in.
 */
export function applyCheckinTransition(
  state: ChallengeCoreState,
  result: CheckinResult,
  nowIso: string = new Date().toISOString(),
): {
  nextState: ChallengeCoreState;
  unitsDelta: -1 | 1;
} {
  if (state.status !== 'active') {
    throw new Error('CHALLENGE_NOT_ACTIVE: Completed or inactive challenges cannot receive ordinary check-ins.');
  }

  const unitsDelta = deriveUnitsDelta(result);

  if (result === 'success') {
    const nextRemaining = Math.max(0, state.remainingUnits - 1);
    const nextSuccessful = state.successfulDays + 1;
    const isNowComplete = nextRemaining === 0;

    return {
      unitsDelta,
      nextState: {
        initialUnits: state.initialUnits,
        remainingUnits: nextRemaining,
        successfulDays: nextSuccessful,
        relapseCount: state.relapseCount,
        status: isNowComplete ? 'completed' : state.status,
        completedAt: isNowComplete ? nowIso : state.completedAt,
      },
    };
  }

  // Relapse adds 1 unit, increments relapse_count, and NEVER erases historical successful_days.
  return {
    unitsDelta,
    nextState: {
      initialUnits: state.initialUnits,
      remainingUnits: state.remainingUnits + 1,
      successfulDays: state.successfulDays,
      relapseCount: state.relapseCount + 1,
      status: state.status,
      completedAt: state.completedAt,
    },
  };
}

/**
 * Missed days do not create a relapse event automatically and do not alter remaining units.
 */
export function applyMissedDayNoOp(state: ChallengeCoreState): ChallengeCoreState {
  return { ...state };
}

/**
 * Calculates net progress percentage clamped between 0 and 100.
 * If remaining_units > 66, returns 0% and flags extra units for supportive UI copy.
 */
export function calculateProgressMetrics(
  remainingUnits: number,
  initialUnits: number = INITIAL_MOUNTAIN_UNITS,
): {
  netUnitsRemoved: number;
  netProgressPercent: number;
  extraUnitsAboveInitial: number;
  isAboveInitial: boolean;
} {
  const safeInitial = initialUnits > 0 ? initialUnits : INITIAL_MOUNTAIN_UNITS;
  const safeRemaining = Math.max(0, remainingUnits);
  const netUnitsRemoved = safeInitial - safeRemaining;
  const rawPercent = ((safeInitial - safeRemaining) / safeInitial) * 100;
  const clampedPercent = Math.min(100, Math.max(0, Math.round(rawPercent * 10) / 10));
  const extraUnitsAboveInitial = Math.max(0, safeRemaining - safeInitial);

  return {
    netUnitsRemoved,
    netProgressPercent: clampedPercent,
    extraUnitsAboveInitial,
    isAboveInitial: safeRemaining > safeInitial,
  };
}

/**
 * Validates check-in eligibility before committing to DB.
 */
export function validateCheckinEligibility(params: {
  challengeStatus: ChallengeStatus;
  requestedLocalDate: string;
  challengeTimezone: string;
  existingCheckinDates: Set<string>;
  now?: Date;
}): { valid: true } | { valid: false; code: string; message: string } {
  const {
    challengeStatus,
    requestedLocalDate,
    challengeTimezone,
    existingCheckinDates,
    now = new Date(),
  } = params;

  if (challengeStatus !== 'active') {
    return {
      valid: false,
      code: 'CHALLENGE_NOT_ACTIVE',
      message: 'This challenge is already completed or inactive and cannot receive new daily check-ins.',
    };
  }

  if (!isValidLocalDateFormat(requestedLocalDate)) {
    return {
      valid: false,
      code: 'INVALID_LOCAL_DATE',
      message: 'Check-in date must be a valid YYYY-MM-DD local calendar date.',
    };
  }

  if (isFutureLocalDate(requestedLocalDate, challengeTimezone, now)) {
    return {
      valid: false,
      code: 'FUTURE_DATE_REJECTED',
      message: 'Future-dated check-ins are not permitted.',
    };
  }

  if (existingCheckinDates.has(requestedLocalDate)) {
    return {
      valid: false,
      code: 'DUPLICATE_CHECKIN',
      message: `A check-in has already been recorded for ${requestedLocalDate}. Only one check-in is allowed per calendar day.`,
    };
  }

  return { valid: true };
}

/**
 * Determines which non-punitive achievement milestones are unlocked,
 * including cumulative day milestones and every-11-unit carved reward badges.
 */
export function getEligibleAchievementTypes(
  successfulDays: number,
  remainingUnits: number,
  initialUnits: number = INITIAL_MOUNTAIN_UNITS,
): string[] {
  const unlocked: string[] = [];
  const safeInitial = initialUnits > 0 ? initialUnits : INITIAL_MOUNTAIN_UNITS;
  const netCarvedUnits = Math.max(0, safeInitial - Math.max(0, remainingUnits));

  for (const milestone of ACHIEVEMENT_MILESTONES) {
    if (
      milestone.requiredSuccessfulDays !== undefined &&
      successfulDays >= milestone.requiredSuccessfulDays
    ) {
      unlocked.push(milestone.type);
    }
    if (milestone.requiresCompletion && remainingUnits === 0) {
      unlocked.push(milestone.type);
    }
  }

  for (const carvedMilestone of CARVED_UNIT_MILESTONES) {
    if (
      carvedMilestone.requiredCarvedUnits !== undefined &&
      netCarvedUnits >= carvedMilestone.requiredCarvedUnits
    ) {
      unlocked.push(carvedMilestone.type);
    }
  }

  return unlocked;
}

export interface EvaluatedCarvedBadge {
  milestone: AchievementMilestoneDefinition;
  stageNumber: number;
  requiredCarvedUnits: number;
  targetRemainingUnits: number;
  isUnlocked: boolean;
  unlockedAt: string | null;
  progressUnits: number;
  progressPercent: number;
  unitsRemainingToUnlock: number;
}

export interface CarvedMilestonesSummary {
  netCarvedUnits: number;
  initialUnits: number;
  remainingUnits: number;
  unlockedCount: number;
  totalCount: number;
  nextBadge: EvaluatedCarvedBadge | null;
  unitsUntilNextBadge: number;
  currentSegmentProgressUnits: number;
  currentSegmentPercent: number;
  badges: EvaluatedCarvedBadge[];
}

/**
 * Evaluates all 6 milestone reward badges (unlocking every 11 units carved down:
 * 11, 22, 33, 44, 55, and 66 units) while permanently honoring persisted unlocked records.
 */
export function evaluateCarvedUnitMilestones(params: {
  remainingUnits: number;
  initialUnits?: number;
  unlockedRecords?: Array<{ achievementType: string; unlockedAt?: string }>;
}): CarvedMilestonesSummary {
  const safeInitial =
    params.initialUnits && params.initialUnits > 0
      ? params.initialUnits
      : INITIAL_MOUNTAIN_UNITS;
  const safeRemaining = Math.max(0, params.remainingUnits);
  const netCarvedUnits = Math.max(0, safeInitial - safeRemaining);

  const unlockedMap = new Map<string, string | null>();
  for (const rec of params.unlockedRecords || []) {
    unlockedMap.set(rec.achievementType, rec.unlockedAt || null);
  }

  const badges: EvaluatedCarvedBadge[] = CARVED_UNIT_MILESTONES.map(
    (milestone, index) => {
      const requiredCarvedUnits =
        milestone.requiredCarvedUnits ??
        (index + 1) * CARVED_UNIT_MILESTONE_STEP;
      const targetRemainingUnits =
        milestone.targetRemainingUnits ??
        Math.max(0, safeInitial - requiredCarvedUnits);
      const persisted = unlockedMap.has(milestone.type);
      const isUnlocked = persisted || netCarvedUnits >= requiredCarvedUnits;
      const clampedCarved = Math.min(requiredCarvedUnits, netCarvedUnits);
      const progressPercent = isUnlocked
        ? 100
        : Math.round((clampedCarved / requiredCarvedUnits) * 100);
      const unitsRemainingToUnlock = isUnlocked
        ? 0
        : Math.max(0, requiredCarvedUnits - netCarvedUnits);

      return {
        milestone,
        stageNumber: milestone.stageNumber ?? index + 1,
        requiredCarvedUnits,
        targetRemainingUnits,
        isUnlocked,
        unlockedAt: unlockedMap.get(milestone.type) ?? null,
        progressUnits: isUnlocked ? requiredCarvedUnits : clampedCarved,
        progressPercent,
        unitsRemainingToUnlock,
      };
    },
  );

  const unlockedCount = badges.filter((b) => b.isUnlocked).length;
  const nextBadge = badges.find((b) => !b.isUnlocked) || null;
  const unitsUntilNextBadge = nextBadge
    ? nextBadge.unitsRemainingToUnlock
    : 0;

  let currentSegmentProgressUnits = CARVED_UNIT_MILESTONE_STEP;
  let currentSegmentPercent = 100;
  if (nextBadge) {
    const prevThreshold = Math.max(
      0,
      nextBadge.requiredCarvedUnits - CARVED_UNIT_MILESTONE_STEP,
    );
    const unitsInSegment = Math.max(
      0,
      Math.min(CARVED_UNIT_MILESTONE_STEP, netCarvedUnits - prevThreshold),
    );
    currentSegmentProgressUnits = unitsInSegment;
    currentSegmentPercent = Math.round(
      (unitsInSegment / CARVED_UNIT_MILESTONE_STEP) * 100,
    );
  }

  return {
    netCarvedUnits,
    initialUnits: safeInitial,
    remainingUnits: safeRemaining,
    unlockedCount,
    totalCount: badges.length,
    nextBadge,
    unitsUntilNextBadge,
    currentSegmentProgressUnits,
    currentSegmentPercent,
    badges,
  };
}

/**
 * Accurately calculates consecutive daily success streaks and longest success streak.
 * A missed day or relapse breaks the consecutive daily streak, without affecting
 * overall mountain units or cumulative successful_days.
 */
export function calculateSuccessStreaks(
  checkins: Array<Pick<DailyCheckinRecord, 'localDate' | 'result'>>,
  todayLocalDate: string,
): {
  currentSuccessStreak: number;
  longestSuccessStreak: number;
} {
  const byDate = new Map<string, CheckinResult>();
  for (const c of checkins) {
    byDate.set(c.localDate, c.result);
  }

  const successDates = Array.from(byDate.entries())
    .filter(([, res]) => res === 'success')
    .map(([date]) => date)
    .sort(compareLocalDates);

  if (successDates.length === 0) {
    return { currentSuccessStreak: 0, longestSuccessStreak: 0 };
  }

  let longest = 1;
  let running = 1;
  for (let i = 1; i < successDates.length; i++) {
    const expectedNext = addDaysToLocalDate(successDates[i - 1], 1);
    if (successDates[i] === expectedNext) {
      running += 1;
      if (running > longest) longest = running;
    } else {
      running = 1;
    }
  }

  // Current streak is valid if the user succeeded today, or succeeded yesterday and hasn't checked in today yet.
  let current = 0;
  let cursor = todayLocalDate;
  const todayResult = byDate.get(todayLocalDate);

  if (todayResult === 'relapse') {
    return { currentSuccessStreak: 0, longestSuccessStreak: longest };
  }

  if (todayResult === undefined) {
    // Today has no check-in yet; check if streak is alive as of yesterday
    cursor = addDaysToLocalDate(todayLocalDate, -1);
  }

  while (byDate.get(cursor) === 'success') {
    current += 1;
    cursor = addDaysToLocalDate(cursor, -1);
  }

  return {
    currentSuccessStreak: current,
    longestSuccessStreak: longest,
  };
}

/**
 * Builds complete analytics summary for a challenge.
 */
export function buildChallengeAnalytics(params: {
  challengeId: string;
  startDate: string;
  initialUnits: number;
  remainingUnits: number;
  successfulDays: number;
  relapseCount: number;
  checkins: DailyCheckinRecord[];
  todayLocalDate: string;
}): ChallengeAnalyticsSummary {
  const {
    challengeId,
    startDate,
    initialUnits,
    remainingUnits,
    successfulDays,
    relapseCount,
    checkins,
    todayLocalDate,
  } = params;

  const progress = calculateProgressMetrics(remainingUnits, initialUnits);
  const effectiveStart =
    checkins.length > 0 && compareLocalDates(checkins[0].localDate, startDate) < 0
      ? checkins[0].localDate
      : startDate;

  const allDates = listLocalDatesBetween(effectiveStart, todayLocalDate);
  const calendarDurationDays = Math.max(
    1,
    calculateChallengeDayNumber(effectiveStart, todayLocalDate),
  );

  const checkinMap = new Map<string, DailyCheckinRecord>();
  for (const c of checkins) {
    checkinMap.set(c.localDate, c);
  }

  let missedDaysCount = 0;
  let simulatedUnits = initialUnits;
  const elevationTimeline: ChallengeAnalyticsSummary['elevationTimeline'] = [
    {
      date: effectiveStart,
      remainingUnits: initialUnits,
      result: 'start',
      label: 'Base Camp (66 Units)',
    },
  ];

  for (const dateStr of allDates) {
    const entry = checkinMap.get(dateStr);
    if (entry) {
      if (entry.result === 'success') {
        simulatedUnits = Math.max(0, simulatedUnits - 1);
      } else {
        simulatedUnits = simulatedUnits + 1;
      }
      elevationTimeline.push({
        date: dateStr,
        remainingUnits: simulatedUnits,
        result: entry.result,
        label: entry.result === 'success' ? 'Goal Met (-1 unit)' : 'Setback (+1 unit)',
      });
    } else if (compareLocalDates(dateStr, todayLocalDate) < 0) {
      missedDaysCount += 1;
      elevationTimeline.push({
        date: dateStr,
        remainingUnits: simulatedUnits,
        result: 'missed',
        label: 'No check-in (0 change)',
      });
    }
  }

  const streaks = calculateSuccessStreaks(checkins, todayLocalDate);

  return {
    challengeId,
    successfulDays,
    relapseCount,
    remainingUnits,
    initialUnits,
    netUnitsRemoved: progress.netUnitsRemoved,
    netProgressPercent: progress.netProgressPercent,
    extraUnitsAboveInitial: progress.extraUnitsAboveInitial,
    calendarDurationDays,
    missedDaysCount,
    currentSuccessStreak: streaks.currentSuccessStreak,
    longestSuccessStreak: streaks.longestSuccessStreak,
    elevationTimeline,
  };
}

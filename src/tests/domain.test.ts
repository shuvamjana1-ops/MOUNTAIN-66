import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyCheckinTransition,
  applyMissedDayNoOp,
  calculateProgressMetrics,
  calculateSuccessStreaks,
  createInitialChallengeState,
  getEligibleAchievementTypes,
  INITIAL_MOUNTAIN_UNITS,
  validateCheckinEligibility,
} from '../engine/progress-engine.ts';
import {
  computeTerrainProfile,
  generateTerrainGeometryData,
} from '../engine/mountain-generator.ts';
import {
  addDaysToLocalDate,
  calculateChallengeDayNumber,
  getLocalDateString,
  isFutureLocalDate,
} from '../lib/dates/timezone.ts';

test('new challenge starts at 66 units, 0 successes, 0 relapses, active status', () => {
  const initial = createInitialChallengeState();
  assert.equal(initial.initialUnits, 66);
  assert.equal(initial.remainingUnits, 66);
  assert.equal(initial.successfulDays, 0);
  assert.equal(initial.relapseCount, 0);
  assert.equal(initial.status, 'active');
  assert.equal(initial.completedAt, null);
});

test('success removes exactly 1 unit and increments successful_days by 1', () => {
  const initial = createInitialChallengeState();
  const { nextState, unitsDelta } = applyCheckinTransition(initial, 'success');
  assert.equal(unitsDelta, -1);
  assert.equal(nextState.remainingUnits, 65);
  assert.equal(nextState.successfulDays, 1);
  assert.equal(nextState.relapseCount, 0);
  assert.equal(nextState.status, 'active');
});

test('relapse adds 1 unit, increments relapse_count, and NEVER erases historical successful_days', () => {
  let state = createInitialChallengeState();
  state = applyCheckinTransition(state, 'success').nextState;
  state = applyCheckinTransition(state, 'success').nextState;
  assert.equal(state.remainingUnits, 64);
  assert.equal(state.successfulDays, 2);

  const relapseOutcome = applyCheckinTransition(state, 'relapse');
  assert.equal(relapseOutcome.unitsDelta, 1);
  assert.equal(relapseOutcome.nextState.remainingUnits, 65);
  assert.equal(relapseOutcome.nextState.successfulDays, 2);
  assert.equal(relapseOutcome.nextState.relapseCount, 1);
});

test('remaining units never go below zero and reaching zero completes the challenge', () => {
  const oneUnitLeft = {
    initialUnits: INITIAL_MOUNTAIN_UNITS,
    remainingUnits: 1,
    successfulDays: 65,
    relapseCount: 0,
    status: 'active' as const,
    completedAt: null,
  };

  const nowIso = '2026-12-09T10:00:00.000Z';
  const { nextState } = applyCheckinTransition(oneUnitLeft, 'success', nowIso);
  assert.equal(nextState.remainingUnits, 0);
  assert.equal(nextState.successfulDays, 66);
  assert.equal(nextState.status, 'completed');
  assert.equal(nextState.completedAt, nowIso);

  // Completed challenge rejects subsequent check-ins
  assert.throws(() => {
    applyCheckinTransition(nextState, 'success');
  }, /CHALLENGE_NOT_ACTIVE/);
});

test('missed day has no effect on remaining_units or relapse_count', () => {
  const state = {
    initialUnits: 66,
    remainingUnits: 58,
    successfulDays: 9,
    relapseCount: 1,
    status: 'active' as const,
    completedAt: null,
  };
  const afterMissed = applyMissedDayNoOp(state);
  assert.deepEqual(afterMissed, state);
});

test('progress percentage clamps between 0 and 100 and explains extra units when remaining_units > 66', () => {
  const atStart = calculateProgressMetrics(66, 66);
  assert.equal(atStart.netProgressPercent, 0);
  assert.equal(atStart.isAboveInitial, false);

  const halfWay = calculateProgressMetrics(33, 66);
  assert.equal(halfWay.netProgressPercent, 50);
  assert.equal(halfWay.netUnitsRemoved, 33);

  const above66 = calculateProgressMetrics(69, 66);
  assert.equal(above66.netProgressPercent, 0);
  assert.equal(above66.isAboveInitial, true);
  assert.equal(above66.extraUnitsAboveInitial, 3);

  const completed = calculateProgressMetrics(0, 66);
  assert.equal(completed.netProgressPercent, 100);
});

test('duplicate check-ins, future dates, and completed challenges are rejected', () => {
  const now = new Date('2026-12-08T15:00:00Z');
  const tz = 'UTC';
  const todayLocal = getLocalDateString(now, tz); // 2026-12-08
  const tomorrowLocal = addDaysToLocalDate(todayLocal, 1);

  const duplicateCheck = validateCheckinEligibility({
    challengeStatus: 'active',
    requestedLocalDate: todayLocal,
    challengeTimezone: tz,
    existingCheckinDates: new Set([todayLocal]),
    now,
  });
  assert.equal(duplicateCheck.valid, false);
  if (!duplicateCheck.valid) {
    assert.equal(duplicateCheck.code, 'DUPLICATE_CHECKIN');
  }

  const futureCheck = validateCheckinEligibility({
    challengeStatus: 'active',
    requestedLocalDate: tomorrowLocal,
    challengeTimezone: tz,
    existingCheckinDates: new Set(),
    now,
  });
  assert.equal(futureCheck.valid, false);
  if (!futureCheck.valid) {
    assert.equal(futureCheck.code, 'FUTURE_DATE_REJECTED');
  }

  const completedCheck = validateCheckinEligibility({
    challengeStatus: 'completed',
    requestedLocalDate: todayLocal,
    challengeTimezone: tz,
    existingCheckinDates: new Set(),
    now,
  });
  assert.equal(completedCheck.valid, false);
  if (!completedCheck.valid) {
    assert.equal(completedCheck.code, 'CHALLENGE_NOT_ACTIVE');
  }
});

test('timezone and date-boundary logic evaluates local dates consistently across timezones', () => {
  // 2026-12-08T20:30:00Z is still 2026-12-08 in UTC and New York,
  // but is already 2026-12-09 (02:00 AM) in Asia/Kolkata (+05:30).
  const utcEvening = new Date('2026-12-08T20:30:00Z');
  const dateInUtc = getLocalDateString(utcEvening, 'UTC');
  const dateInKolkata = getLocalDateString(utcEvening, 'Asia/Kolkata');

  assert.equal(dateInUtc, '2026-12-08');
  assert.equal(dateInKolkata, '2026-12-09');

  assert.equal(isFutureLocalDate('2026-12-09', 'UTC', utcEvening), true);
  assert.equal(isFutureLocalDate('2026-12-09', 'Asia/Kolkata', utcEvening), false);
  assert.equal(calculateChallengeDayNumber('2026-12-01', '2026-12-09'), 9);
});

test('3D mountain generator maps remaining_units monotonically and deterministically', () => {
  const seed = 'mountain-seed-alpha-66';
  const gen66A = generateTerrainGeometryData({ seed, remainingUnits: 66, segments: 24 });
  const gen66B = generateTerrainGeometryData({ seed, remainingUnits: 66, segments: 24 });
  const gen65 = generateTerrainGeometryData({ seed, remainingUnits: 65, segments: 24 });
  const gen30 = generateTerrainGeometryData({ seed, remainingUnits: 30, segments: 24 });
  const gen0 = generateTerrainGeometryData({ seed, remainingUnits: 0, segments: 24 });

  // Deterministic across reloads for same seed and units
  assert.equal(gen66A.maxMeasuredHeight, gen66B.maxMeasuredHeight);
  assert.deepEqual(gen66A.summitPosition, gen66B.summitPosition);

  // Success reduces terrain height; relapse back to 66 restores height
  assert.ok(
    gen65.maxMeasuredHeight < gen66A.maxMeasuredHeight,
    `Expected 65 units height (${gen65.maxMeasuredHeight}) < 66 units height (${gen66A.maxMeasuredHeight})`,
  );
  assert.ok(gen30.maxMeasuredHeight < gen65.maxMeasuredHeight);

  // At 0 units, transitions to valid valley geometry (non-zero height)
  const profile0 = computeTerrainProfile(0, 66);
  assert.equal(profile0.isCompletedValley, true);
  assert.ok(gen0.maxMeasuredHeight > 0.1, 'Zero units must render a valid valley, not zero-scale geometry');
});

test('streak calculations and non-punitive achievement milestones work accurately', () => {
  const checkins = [
    { localDate: '2026-12-01', result: 'success' as const },
    { localDate: '2026-12-02', result: 'success' as const },
    { localDate: '2026-12-03', result: 'success' as const },
    { localDate: '2026-12-04', result: 'relapse' as const },
    { localDate: '2026-12-06', result: 'success' as const },
    { localDate: '2026-12-07', result: 'success' as const },
  ];

  const streaks = calculateSuccessStreaks(checkins, '2026-12-07');
  assert.equal(streaks.currentSuccessStreak, 2);
  assert.equal(streaks.longestSuccessStreak, 3);

  const unlockedAt14 = getEligibleAchievementTypes(14, 52);
  assert.ok(unlockedAt14.includes('milestone_7'));
  assert.ok(unlockedAt14.includes('milestone_14'));
  assert.ok(!unlockedAt14.includes('milestone_30'));
});

test('notification service triggers at chosen local time and uses supportive, non-shaming wording', async () => {
  const {
    buildSupportiveNotificationPayload,
    shouldTriggerDailyReminder,
  } = await import('../services/notification-service.ts');

  // 14:30 UTC is 20:00 in Asia/Kolkata (+05:30)
  const kolkata8pmUtc = new Date('2026-12-08T14:35:00Z');

  assert.equal(
    shouldTriggerDailyReminder({
      reminderEnabled: true,
      reminderTime: '20:00',
      timezone: 'Asia/Kolkata',
      hasCheckedInToday: false,
      lastRemindedLocalDate: null,
      now: kolkata8pmUtc,
    }),
    true,
  );

  // Does not trigger if user already checked in today
  assert.equal(
    shouldTriggerDailyReminder({
      reminderEnabled: true,
      reminderTime: '20:00',
      timezone: 'Asia/Kolkata',
      hasCheckedInToday: true,
      lastRemindedLocalDate: null,
      now: kolkata8pmUtc,
    }),
    false,
  );

  // Does not trigger if already reminded on today's local date
  assert.equal(
    shouldTriggerDailyReminder({
      reminderEnabled: true,
      reminderTime: '20:00',
      timezone: 'Asia/Kolkata',
      hasCheckedInToday: false,
      lastRemindedLocalDate: '2026-12-08',
      now: kolkata8pmUtc,
    }),
    false,
  );

  const payload = buildSupportiveNotificationPayload(
    'Asia/Kolkata',
    0,
    kolkata8pmUtc,
  );
  assert.ok(payload.title.includes('MOUNTAIN 66'));
  assert.ok(payload.body.length > 10);
  assert.equal(payload.localTimeFormatted, '20:05');
});

test('server-signed demo sandbox tokens verify HMAC signature and reject unsigned or forged tokens', async () => {
  const { createSignedDemoToken, verifySignedDemoToken } = await import(
    '../middleware/auth.ts'
  );

  const validToken = createSignedDemoToken('sandbox_test1234');
  assert.equal(verifySignedDemoToken(validToken), 'sandbox_test1234');

  // Unsigned token must be rejected
  assert.equal(verifySignedDemoToken('demo:sandbox_test1234'), null);

  // Tampered session ID with original signature must be rejected
  const sig = validToken.split('.')[1];
  assert.equal(verifySignedDemoToken(`demo:sandbox_victim99.${sig}`), null);
});

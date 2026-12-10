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
  const { createSignedDemoTokenWeb, verifySignedDemoTokenWeb } = await import(
    '../lib/cloudflare-auth.ts'
  );

  const env = { DEMO_SESSION_SECRET: 'test-cloudflare-demo-secret-32-chars-minimum' };
  const validToken = await createSignedDemoTokenWeb('sandbox_test1234', env);
  assert.equal(await verifySignedDemoTokenWeb(validToken, env), 'sandbox_test1234');

  // Unsigned token must be rejected
  assert.equal(await verifySignedDemoTokenWeb('demo:sandbox_test1234', env), null);

  // Tampered session ID with original signature must be rejected
  const sig = validToken.split('.')[1];
  assert.equal(
    await verifySignedDemoTokenWeb(`demo:sandbox_victim99.${sig}`, env),
    null,
  );
});

test('Cloudflare Web Crypto RS256 Firebase ID token verifier validates real signatures and rejects forged or expired JWTs', async () => {
  const { verifyFirebaseIdTokenWeb } = await import('../lib/cloudflare-auth.ts');

  // Generate an ephemeral 2048-bit RSA keypair using standard Web Crypto
  const keyPair = await globalThis.crypto.subtle.generateKey(
    {
      name: 'RSASSA-PKCS1-v1_5',
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: 'SHA-256',
    },
    true,
    ['sign', 'verify'],
  );

  const publicJwk = (await globalThis.crypto.subtle.exportKey(
    'jwk',
    keyPair.publicKey,
  )) as JsonWebKey & { kid?: string };
  publicJwk.kid = 'test-firebase-key-1';

  const toBase64Url = (input: string | Uint8Array): string => {
    const bytes =
      typeof input === 'string' ? new TextEncoder().encode(input) : input;
    let binary = '';
    for (let i = 0; i < bytes.length; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return globalThis
      .btoa(binary)
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');
  };

  const signJwt = async (payloadObj: Record<string, unknown>, kid = 'test-firebase-key-1') => {
    const headerB64 = toBase64Url(JSON.stringify({ alg: 'RS256', kid, typ: 'JWT' }));
    const payloadB64 = toBase64Url(JSON.stringify(payloadObj));
    const signingInput = new TextEncoder().encode(`${headerB64}.${payloadB64}`);
    const sigBuf = await globalThis.crypto.subtle.sign(
      'RSASSA-PKCS1-v1_5',
      keyPair.privateKey,
      signingInput,
    );
    return `${headerB64}.${payloadB64}.${toBase64Url(new Uint8Array(sigBuf))}`;
  };

  const nowSec = Math.floor(Date.now() / 1000);
  const env = { FIREBASE_PROJECT_ID: 'mountain66-cloudflare-test' };

  // 1. Valid Firebase ID Token passes verification
  const validJwt = await signJwt({
    iss: 'https://securetoken.google.com/mountain66-cloudflare-test',
    aud: 'mountain66-cloudflare-test',
    sub: 'firebase_user_abc123',
    email: 'climber@mountain66.app',
    name: 'Alpine Climber',
    iat: nowSec - 60,
    exp: nowSec + 3600,
    auth_time: nowSec - 60,
  });

  const verified = await verifyFirebaseIdTokenWeb(validJwt, env, [publicJwk]);
  assert.equal(verified.sub, 'firebase_user_abc123');
  assert.equal(verified.email, 'climber@mountain66.app');

  // 2. Expired token is rejected
  const expiredJwt = await signJwt({
    iss: 'https://securetoken.google.com/mountain66-cloudflare-test',
    aud: 'mountain66-cloudflare-test',
    sub: 'firebase_user_abc123',
    iat: nowSec - 7200,
    exp: nowSec - 3600,
  });
  await assert.rejects(async () => {
    await verifyFirebaseIdTokenWeb(expiredJwt, env, [publicJwk]);
  }, /expired/i);

  // 3. Wrong audience is rejected
  const wrongAudJwt = await signJwt({
    iss: 'https://securetoken.google.com/mountain66-cloudflare-test',
    aud: 'some-other-project',
    sub: 'firebase_user_abc123',
    iat: nowSec - 60,
    exp: nowSec + 3600,
  });
  await assert.rejects(async () => {
    await verifyFirebaseIdTokenWeb(wrongAudJwt, env, [publicJwk]);
  }, /audience/i);

  // 4. Tampered payload with original signature is rejected
  const [h, , s] = validJwt.split('.');
  const tamperedPayload = toBase64Url(
    JSON.stringify({
      iss: 'https://securetoken.google.com/mountain66-cloudflare-test',
      aud: 'mountain66-cloudflare-test',
      sub: 'attacker_uid_999',
      iat: nowSec - 60,
      exp: nowSec + 3600,
    }),
  );
  await assert.rejects(async () => {
    await verifyFirebaseIdTokenWeb(`${h}.${tamperedPayload}.${s}`, env, [publicJwk]);
  }, /signature/i);
});

test('Cloudflare Pages Function Web Fetch API router issues signed demo tokens and rejects unauthenticated requests', async () => {
  const { handleApiRequest } = await import('../worker/api-handler.ts');
  const env = { DEMO_SESSION_SECRET: 'test-cloudflare-demo-secret-32-chars-minimum' };

  // POST /api/auth/demo-session returns a signed HMAC token
  const sessionRes = await handleApiRequest(
    new Request('https://mountain-66.pages.dev/api/auth/demo-session', {
      method: 'POST',
    }),
    env,
  );
  assert.equal(sessionRes.status, 200);
  const sessionData = (await sessionRes.json()) as { token: string };
  assert.ok(sessionData.token.startsWith('demo:sandbox_'));

  // Unauthenticated GET /api/challenges is rejected with 401
  const unauthRes = await handleApiRequest(
    new Request('https://mountain-66.pages.dev/api/challenges', {
      method: 'GET',
    }),
    env,
  );
  assert.equal(unauthRes.status, 401);

  // Forged demo token is rejected with 401 before touching the database
  const forgedRes = await handleApiRequest(
    new Request('https://mountain-66.pages.dev/api/challenges', {
      method: 'GET',
      headers: {
        Authorization: 'Bearer demo:sandbox_forged123',
      },
    }),
    env,
  );
  assert.equal(forgedRes.status, 401);
});

test('Cloudflare Worker entry point performs zero disallowed global-scope operations (code 10021) and works without DB bindings', async () => {
  const origGetRandomValues = globalThis.crypto.getRandomValues.bind(globalThis.crypto);
  const origRandomUUID = globalThis.crypto.randomUUID.bind(globalThis.crypto);
  let globalScopeCalled = false;

  // Guard globalThis.crypto during top-level Worker import
  globalThis.crypto.getRandomValues = (() => {
    globalScopeCalled = true;
    throw new Error('Disallowed operation called within global scope (code 10021)');
  }) as typeof globalThis.crypto.getRandomValues;
  globalThis.crypto.randomUUID = (() => {
    globalScopeCalled = true;
    throw new Error('Disallowed operation called within global scope (code 10021)');
  }) as typeof globalThis.crypto.randomUUID;

  let workerModule;
  try {
    workerModule = await import('../worker/index.ts');
  } finally {
    globalThis.crypto.getRandomValues = origGetRandomValues;
    globalThis.crypto.randomUUID = origRandomUUID;
  }

  assert.equal(globalScopeCalled, false, 'Worker module must not call random generators in global scope');
  assert.ok(workerModule.default && typeof workerModule.default.fetch === 'function');
});

test('persistent email authentication and previous days streak history survive across requests and reloads', async () => {
  const { handleApiRequest } = await import('../worker/api-handler.ts');
  const { deriveEmailUserIdWeb } = await import('../lib/cloudflare-auth.ts');
  const env = { DEMO_SESSION_SECRET: 'test-cloudflare-demo-secret-32-chars-minimum' };

  const testEmail = `climber.persist.${Date.now()}@mountain66.app`;
  const uid1 = await deriveEmailUserIdWeb(testEmail);
  const uid2 = await deriveEmailUserIdWeb(testEmail.toUpperCase());
  assert.equal(uid1, uid2, 'Normalized email must deterministically map to the same user ID');

  // 1. Authenticate via POST /api/auth/email-session
  const loginRes = await handleApiRequest(
    new Request('https://mountain-66.pages.dev/api/auth/email-session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: testEmail,
        password: 'MountainPassword66!',
        seedPreviousStreak: true,
      }),
    }),
    env,
  );
  assert.equal(loginRes.status, 200);
  const loginData = (await loginRes.json()) as {
    token: string;
    profile: { id: string; email: string };
  };
  assert.ok(loginData.token.startsWith('mtn66_sess:'));
  assert.equal(loginData.profile.id, uid1);

  const authHeaders = {
    Authorization: `Bearer ${loginData.token}`,
    'Content-Type': 'application/json',
  };

  try {
    // 2. Fetch challenges using the persisted session token (simulating page refresh)
    const listRes = await handleApiRequest(
      new Request('https://mountain-66.pages.dev/api/challenges', {
        method: 'GET',
        headers: authHeaders,
      }),
      env,
    );
    assert.equal(listRes.status, 200);
    const { challenges } = (await listRes.json()) as {
      challenges: Array<{
        id: string;
        remainingUnits: number;
        successfulDays: number;
      }>;
    };
    assert.equal(challenges.length, 1);
    assert.equal(challenges[0].remainingUnits, 63);
    assert.equal(challenges[0].successfulDays, 3);

    // 3. Fetch challenge detail and verify previous 3 days check-ins and 3-day streak
    const detailRes = await handleApiRequest(
      new Request(
        `https://mountain-66.pages.dev/api/challenges/${challenges[0].id}`,
        {
          method: 'GET',
          headers: authHeaders,
        },
      ),
      env,
    );
    assert.equal(detailRes.status, 200);
    const detail = (await detailRes.json()) as {
      checkins: Array<{ localDate: string; result: string; note: string | null }>;
      analytics: { currentSuccessStreak: number; longestSuccessStreak: number };
    };
    assert.equal(detail.checkins.length, 3);
    assert.equal(detail.analytics.currentSuccessStreak, 3);
    assert.equal(detail.analytics.longestSuccessStreak, 3);
  } finally {
    await handleApiRequest(
      new Request('https://mountain-66.pages.dev/api/profile', {
        method: 'DELETE',
        headers: authHeaders,
      }),
      env,
    );
  }
});

test('milestone reward badges unlock every 11 units carved down (11, 22, 33, 44, 55, 66) and remain permanently earned', async () => {
  const {
    CARVED_UNIT_MILESTONES,
    evaluateCarvedUnitMilestones,
  } = await import('../engine/progress-engine.ts');

  assert.equal(CARVED_UNIT_MILESTONES.length, 6);

  // At 10 units carved (56u remaining), carved_11 is not unlocked yet
  const at10 = getEligibleAchievementTypes(10, 56, 66);
  assert.ok(!at10.includes('carved_11'));

  // Exact 11-unit thresholds: 55u, 44u, 33u, 22u, 11u, 0u remaining
  const thresholds = [
    { remaining: 55, expected: ['carved_11'] },
    { remaining: 44, expected: ['carved_11', 'carved_22'] },
    { remaining: 33, expected: ['carved_11', 'carved_22', 'carved_33'] },
    { remaining: 22, expected: ['carved_11', 'carved_22', 'carved_33', 'carved_44'] },
    { remaining: 11, expected: ['carved_11', 'carved_22', 'carved_33', 'carved_44', 'carved_55'] },
    { remaining: 0, expected: ['carved_11', 'carved_22', 'carved_33', 'carved_44', 'carved_55', 'carved_66'] },
  ];

  for (const t of thresholds) {
    const carved = 66 - t.remaining;
    const unlocked = getEligibleAchievementTypes(carved, t.remaining, 66);
    for (const badgeType of t.expected) {
      assert.ok(
        unlocked.includes(badgeType),
        `Expected ${badgeType} to unlock at ${carved} carved units (${t.remaining}u remaining)`,
      );
    }
  }

  // Next badge tracker accurately computes units remaining to next 11-unit checkpoint
  const at3Carved = evaluateCarvedUnitMilestones({
    remainingUnits: 63,
    initialUnits: 66,
    unlockedRecords: [],
  });
  assert.equal(at3Carved.netCarvedUnits, 3);
  assert.equal(at3Carved.unlockedCount, 0);
  assert.equal(at3Carved.nextBadge?.milestone.type, 'carved_11');
  assert.equal(at3Carved.unitsUntilNextBadge, 8);

  // Once persisted, a setback (+1u back to 56u remaining) NEVER revokes an already earned 11u reward badge
  const afterSetback = evaluateCarvedUnitMilestones({
    remainingUnits: 56,
    initialUnits: 66,
    unlockedRecords: [{ achievementType: 'carved_11', unlockedAt: '2026-12-09T12:00:00.000Z' }],
  });
  assert.equal(afterSetback.unlockedCount, 1);
  assert.equal(afterSetback.badges[0].isUnlocked, true);
  assert.equal(afterSetback.nextBadge?.milestone.type, 'carved_22');
});



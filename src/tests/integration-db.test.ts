import test from 'node:test';
import assert from 'node:assert/strict';
import * as dotenv from 'dotenv';
import {
  correctExistingCheckin,
  createChallengeForUser,
  deleteUserAccountData,
  DomainOperationError,
  ensureUserProfile,
  getChallengeDetailForUser,
  submitAtomicCheckin,
} from '../services/mountain-repository.ts';
import { addDaysToLocalDate, getLocalDateString } from '../lib/dates/timezone.ts';

dotenv.config();

test('PostgreSQL integration: atomic check-in, duplicate rejection, relapse, correction, and cross-user isolation', async () => {
  const userA = `test_user_a_${Date.now()}`;
  const userB = `test_user_b_${Date.now()}`;

  try {
    await ensureUserProfile({
      uid: userA,
      email: 'a@test.mountain66.local',
      displayName: 'Climber A',
    });
    await ensureUserProfile({
      uid: userB,
      email: 'b@test.mountain66.local',
      displayName: 'Climber B',
    });

    // 1. Create 66-unit challenge for User A
    const challenge = await createChallengeForUser(userA, {
      name: 'Morning Run & Hydration',
      description: 'Start the day outdoors before checking messages.',
      successCriteria: '20 minutes of outdoor movement before 8:30 AM.',
      timezone: 'UTC',
      reminderEnabled: false,
      reminderTime: '20:00',
      seedHistoricalDemo: true,
    });

    assert.equal(challenge.initialUnits, 66);
    assert.equal(challenge.remainingUnits, 66);
    assert.equal(challenge.successfulDays, 0);
    assert.equal(challenge.relapseCount, 0);
    assert.equal(challenge.status, 'active');

    const todayUtc = getLocalDateString(new Date(), 'UTC');
    const yesterdayUtc = addDaysToLocalDate(todayUtc, -1);
    const tomorrowUtc = addDaysToLocalDate(todayUtc, 1);

    // 2. Submit success check-in for yesterday (66 -> 65 units)
    const firstOutcome = await submitAtomicCheckin({
      uid: userA,
      challengeId: challenge.id,
      result: 'success',
      requestedLocalDate: yesterdayUtc,
      note: 'Completed 25 minute run.',
    });
    assert.equal(firstOutcome.challenge.remainingUnits, 65);
    assert.equal(firstOutcome.challenge.successfulDays, 1);
    assert.equal(firstOutcome.checkin.unitsDelta, -1);

    // 3. Duplicate check-in on the same local_date is rejected at DB/service level
    await assert.rejects(
      async () => {
        await submitAtomicCheckin({
          uid: userA,
          challengeId: challenge.id,
          result: 'success',
          requestedLocalDate: yesterdayUtc,
        });
      },
      (err: unknown) =>
        err instanceof DomainOperationError &&
        err.code === 'DUPLICATE_CHECKIN' &&
        err.statusCode === 409,
    );

    // 4. Future date check-in is rejected
    await assert.rejects(
      async () => {
        await submitAtomicCheckin({
          uid: userA,
          challengeId: challenge.id,
          result: 'success',
          requestedLocalDate: tomorrowUtc,
        });
      },
      (err: unknown) =>
        err instanceof DomainOperationError &&
        err.code === 'FUTURE_DATE_REJECTED',
    );

    // 5. Submit relapse check-in for today (65 -> 66 units, historical successful_days stays 1)
    const relapseOutcome = await submitAtomicCheckin({
      uid: userA,
      challengeId: challenge.id,
      result: 'relapse',
      requestedLocalDate: todayUtc,
      note: 'Slept late after midnight flight.',
    });
    assert.equal(relapseOutcome.challenge.remainingUnits, 66);
    assert.equal(relapseOutcome.challenge.successfulDays, 1);
    assert.equal(relapseOutcome.challenge.relapseCount, 1);
    assert.equal(relapseOutcome.checkin.unitsDelta, 1);

    // 6. Cross-user access denial: User B cannot read or check in on User A's challenge
    await assert.rejects(
      async () => {
        await getChallengeDetailForUser(userB, challenge.id);
      },
      (err: unknown) =>
        err instanceof DomainOperationError && err.statusCode === 404,
    );

    await assert.rejects(
      async () => {
        await submitAtomicCheckin({
          uid: userB,
          challengeId: challenge.id,
          result: 'success',
          requestedLocalDate: todayUtc,
        });
      },
      (err: unknown) =>
        err instanceof DomainOperationError && err.statusCode === 404,
    );

    // 7. Transparent check-in correction flow updates audit log
    const corrected = await correctExistingCheckin({
      uid: userA,
      challengeId: challenge.id,
      input: {
        localDate: todayUtc,
        newResult: 'success',
        reason: 'Tapped setback button by mistake on mobile.',
      },
    });
    assert.equal(corrected.challenge.remainingUnits, 64);
    assert.equal(corrected.challenge.successfulDays, 2);
    assert.equal(corrected.challenge.relapseCount, 0);
    assert.equal(corrected.correction.previousResult, 'relapse');
    assert.equal(corrected.correction.newResult, 'success');

    // 8. Daily reflection journaling updates and persists note in PostgreSQL
    const { updateCheckinJournalNote } = await import(
      '../services/mountain-repository.ts'
    );
    const updatedNoteCheckin = await updateCheckinJournalNote({
      uid: userA,
      challengeId: challenge.id,
      checkinId: corrected.checkin.id,
      note: 'Reflected on evening routine: reading a physical book helped me unwind.',
    });
    assert.equal(
      updatedNoteCheckin.note,
      'Reflected on evening routine: reading a physical book helped me unwind.',
    );
  } finally {
    await deleteUserAccountData(userA);
    await deleteUserAccountData(userB);
  }
});

test('Cloudflare Pages Function Web Fetch handler (handleApiRequest) executes full lifecycle against PostgreSQL', async () => {
  const { handleApiRequest } = await import('../worker/api-handler.ts');
  const env = { DEMO_SESSION_SECRET: 'cloudflare-integration-secret-key-32-bytes' };

  // 1. Issue signed demo session via POST /api/auth/demo-session
  const sessionRes = await handleApiRequest(
    new Request('https://mountain-66.pages.dev/api/auth/demo-session', {
      method: 'POST',
    }),
    env,
  );
  assert.equal(sessionRes.status, 200);
  const { token } = (await sessionRes.json()) as { token: string };
  const authHeaders = {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };

  try {
    // 2. GET /api/profile seeds demo challenge and returns profile
    const profileRes = await handleApiRequest(
      new Request('https://mountain-66.pages.dev/api/profile', {
        method: 'GET',
        headers: authHeaders,
      }),
      env,
    );
    assert.equal(profileRes.status, 200);
    const { profile } = (await profileRes.json()) as {
      profile: { id: string; reminderTime: string };
    };
    assert.ok(profile.id.startsWith('demo_sandbox_'));

    // 3. GET /api/challenges returns the seeded 66-unit challenge
    const listRes = await handleApiRequest(
      new Request('https://mountain-66.pages.dev/api/challenges', {
        method: 'GET',
        headers: authHeaders,
      }),
      env,
    );
    assert.equal(listRes.status, 200);
    const { challenges } = (await listRes.json()) as {
      challenges: Array<{ id: string; remainingUnits: number }>;
    };
    assert.equal(challenges.length, 1);
    assert.equal(challenges[0].remainingUnits, 66);

    // 4. POST /api/challenges/:id/checkins carves 1 unit (66 -> 65) and saves journal note
    const challengeId = challenges[0].id;
    const checkinRes = await handleApiRequest(
      new Request(
        `https://mountain-66.pages.dev/api/challenges/${challengeId}/checkins`,
        {
          method: 'POST',
          headers: authHeaders,
          body: JSON.stringify({
            result: 'success',
            note: 'Verified through Cloudflare Pages Function Web Fetch handler.',
          }),
        },
      ),
      env,
    );
    assert.equal(checkinRes.status, 201);
    const checkinData = (await checkinRes.json()) as {
      challenge: { remainingUnits: number; successfulDays: number };
      latestCheckin: { id: string; note: string };
    };
    assert.equal(checkinData.challenge.remainingUnits, 65);
    assert.equal(checkinData.challenge.successfulDays, 1);
    assert.equal(
      checkinData.latestCheckin.note,
      'Verified through Cloudflare Pages Function Web Fetch handler.',
    );
  } finally {
    // 5. DELETE /api/profile cleans up all user data
    const delRes = await handleApiRequest(
      new Request('https://mountain-66.pages.dev/api/profile', {
        method: 'DELETE',
        headers: authHeaders,
      }),
      env,
    );
    assert.equal(delRes.status, 200);
  }
});

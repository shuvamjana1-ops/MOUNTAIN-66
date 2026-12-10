import { and, asc, desc, eq } from 'drizzle-orm';
import { db as defaultDb } from '../db/index.ts';
import type { MountainDatabase } from '../db/cloudflare-db.ts';
import {
  achievements,
  challenges,
  checkinCorrections,
  dailyCheckins,
  habits,
  profiles,
} from '../db/schema.ts';
import {
  edgeCorrectExistingCheckin,
  edgeCreateChallengeForUser,
  edgeDeleteUserAccountData,
  edgeEnsureDemoSeededChallenge,
  edgeEnsureUserProfile,
  edgeGetChallengeDetailForUser,
  edgeListUserChallenges,
  edgeSeedPreviousDaysStreak,
  edgeSubmitAtomicCheckin,
  edgeSyncClientHistorySnapshot,
  edgeUpdateCheckinJournalNote,
  edgeUpdateUserProfile,
} from './edge-fallback-store.ts';
import {
  applyCheckinTransition,
  buildChallengeAnalytics,
  createInitialChallengeState,
  deriveUnitsDelta,
  getEligibleAchievementTypes,
  INITIAL_MOUNTAIN_UNITS,
} from '../engine/progress-engine.ts';
import {
  addDaysToLocalDate,
  compareLocalDates,
  getLocalDateString,
  isFutureLocalDate,
  isValidLocalDateFormat,
} from '../lib/dates/timezone.ts';
import {
  AchievementRecord,
  ChallengeAnalyticsSummary,
  ChallengeRecord,
  CheckinCorrectionRecord,
  CheckinResult,
  DailyCheckinRecord,
  UserProfile,
} from '../types/mountain.ts';
import {
  CorrectCheckinInput,
  CreateChallengeInput,
  UpdateProfileInput,
} from '../lib/validation/schemas.ts';

const DEFAULT_PREVIOUS_STREAK_NOTES: ReadonlyArray<string> = [
  'Day 1 of streak: Set clear evening boundary and stayed focused on the 66-unit goal.',
  'Day 2 of streak: Replaced evening screen habit with a 20-minute walk and reading.',
  'Day 3 of streak: Felt much calmer at night; momentum is building steadily.',
  'Day 4 of streak: Kept the routine consistent even after a busy afternoon.',
  'Day 5 of streak: Prepared environment early so staying on track felt effortless.',
];

export class DomainOperationError extends Error {
  public readonly code: string;
  public readonly statusCode: number;

  constructor(code: string, message: string, statusCode = 400, cause?: unknown) {
    super(message, cause ? { cause } : undefined);
    this.code = code;
    this.statusCode = statusCode;
  }
}

function mapChallengeRow(
  c: typeof challenges.$inferSelect,
  h?: typeof habits.$inferSelect,
): ChallengeRecord {
  return {
    id: c.id,
    userId: c.userId,
    habitId: c.habitId,
    initialUnits: c.initialUnits,
    remainingUnits: c.remainingUnits,
    successfulDays: c.successfulDays,
    relapseCount: c.relapseCount,
    startDate: c.startDate,
    timezone: c.timezone,
    terrainSeed: c.terrainSeed,
    status: c.status as ChallengeRecord['status'],
    completedAt: c.completedAt ? c.completedAt.toISOString() : null,
    createdAt: c.createdAt.toISOString(),
    updatedAt: c.updatedAt.toISOString(),
    habit: h
      ? {
          id: h.id,
          userId: h.userId,
          name: h.name,
          description: h.description,
          successCriteria: h.successCriteria,
          createdAt: h.createdAt.toISOString(),
          updatedAt: h.updatedAt.toISOString(),
        }
      : undefined,
  };
}

function mapCheckinRow(row: typeof dailyCheckins.$inferSelect): DailyCheckinRecord {
  return {
    id: row.id,
    challengeId: row.challengeId,
    userId: row.userId,
    localDate: row.localDate,
    result: row.result as CheckinResult,
    unitsDelta: (row.unitsDelta === -1 ? -1 : 1) as -1 | 1,
    note: row.note,
    createdAt: row.createdAt.toISOString(),
  };
}

/**
 * Safely registers or fetches the user profile using Drizzle upsert.
 */
export async function ensureUserProfile(
  params: {
    uid: string;
    email: string;
    displayName: string;
    isDemo?: boolean;
  },
  dbClient: MountainDatabase | null = defaultDb,
): Promise<UserProfile> {
  if (!dbClient) {
    return edgeEnsureUserProfile(params);
  }
  try {
    const existing = await dbClient
      .select()
      .from(profiles)
      .where(eq(profiles.id, params.uid));

    if (existing.length > 0) {
      const row = existing[0];
      return {
        id: row.id,
        email: row.email,
        displayName: row.displayName,
        timezone: row.timezone,
        reminderEnabled: row.reminderEnabled,
        reminderTime: row.reminderTime,
        isDemo: params.isDemo,
      };
    }

    const inserted = await dbClient
      .insert(profiles)
      .values({
        id: params.uid,
        email: params.email,
        displayName: params.displayName,
        timezone: 'Asia/Kolkata',
        reminderEnabled: false,
        reminderTime: '20:00',
      })
      .onConflictDoUpdate({
        target: profiles.id,
        set: {
          email: params.email,
          updatedAt: new Date(),
        },
      })
      .returning();

    const row = inserted[0];
    return {
      id: row.id,
      email: row.email,
      displayName: row.displayName,
      timezone: row.timezone,
      reminderEnabled: row.reminderEnabled,
      reminderTime: row.reminderTime,
      isDemo: params.isDemo,
    };
  } catch (error) {
    console.error('Database query failed in ensureUserProfile:', error);
    throw new DomainOperationError(
      'DB_ERROR',
      'Unable to synchronize user profile.',
      500,
      error,
    );
  }
}

export async function updateUserProfile(
  uid: string,
  input: UpdateProfileInput,
  isDemo = false,
  dbClient: MountainDatabase | null = defaultDb,
): Promise<UserProfile> {
  if (!dbClient) {
    return edgeUpdateUserProfile(uid, input, isDemo);
  }
  try {
    const updated = await dbClient
      .update(profiles)
      .set({
        displayName: input.displayName,
        timezone: input.timezone,
        reminderEnabled: input.reminderEnabled,
        reminderTime: input.reminderTime,
        updatedAt: new Date(),
      })
      .where(eq(profiles.id, uid))
      .returning();

    if (updated.length === 0) {
      throw new DomainOperationError('NOT_FOUND', 'User profile not found.', 404);
    }

    const row = updated[0];
    return {
      id: row.id,
      email: row.email,
      displayName: row.displayName,
      timezone: row.timezone,
      reminderEnabled: row.reminderEnabled,
      reminderTime: row.reminderTime,
      isDemo,
    };
  } catch (error) {
    if (error instanceof DomainOperationError) throw error;
    console.error('Database query failed in updateUserProfile:', error);
    throw new DomainOperationError(
      'DB_ERROR',
      'Failed to update profile settings.',
      500,
      error,
    );
  }
}

/**
 * Deletes all user-owned data (cascades from profiles).
 */
export async function deleteUserAccountData(
  uid: string,
  dbClient: MountainDatabase | null = defaultDb,
): Promise<void> {
  if (!dbClient) {
    edgeDeleteUserAccountData(uid);
    return;
  }
  try {
    await dbClient.delete(profiles).where(eq(profiles.id, uid));
  } catch (error) {
    console.error('Database query failed in deleteUserAccountData:', error);
    throw new DomainOperationError(
      'DB_ERROR',
      'Failed to delete user data.',
      500,
      error,
    );
  }
}

/**
 * Lists all challenges belonging to the authenticated user (enforcing ownership).
 */
export async function listUserChallenges(
  uid: string,
  dbClient: MountainDatabase | null = defaultDb,
): Promise<ChallengeRecord[]> {
  if (!dbClient) {
    return edgeListUserChallenges(uid);
  }
  try {
    const rows = await dbClient
      .select({
        challenge: challenges,
        habit: habits,
      })
      .from(challenges)
      .innerJoin(habits, eq(challenges.habitId, habits.id))
      .where(eq(challenges.userId, uid))
      .orderBy(desc(challenges.createdAt));

    return rows.map((r) => mapChallengeRow(r.challenge, r.habit));
  } catch (error) {
    console.error('Database query failed in listUserChallenges:', error);
    throw new DomainOperationError(
      'DB_ERROR',
      'Failed to fetch challenges.',
      500,
      error,
    );
  }
}

/**
 * Creates a new habit and 66-unit challenge atomically.
 * Every new challenge starts at initial_units = 66, remaining_units = 66,
 * successful_days = 0, relapse_count = 0, status = 'active'.
 */
export async function createChallengeForUser(
  uid: string,
  input: CreateChallengeInput,
  dbClient: MountainDatabase | null = defaultDb,
): Promise<ChallengeRecord> {
  if (!dbClient) {
    return edgeCreateChallengeForUser(uid, input);
  }
  try {
    return await dbClient.transaction(async (tx) => {
      const habitId = globalThis.crypto.randomUUID();
      const challengeId = globalThis.crypto.randomUUID();
      const now = new Date();
      const todayLocal = getLocalDateString(now, input.timezone);
      const initialState = createInitialChallengeState();
      const terrainSeed = `mtn66-${challengeId.slice(0, 8)}-${Date.now().toString(36)}`;

      const startDate = input.seedHistoricalDemo
        ? addDaysToLocalDate(todayLocal, -5)
        : todayLocal;

      const [habitRow] = await tx
        .insert(habits)
        .values({
          id: habitId,
          userId: uid,
          name: input.name,
          description: input.description || null,
          successCriteria: input.successCriteria,
        })
        .returning();

      const [challengeRow] = await tx
        .insert(challenges)
        .values({
          id: challengeId,
          userId: uid,
          habitId: habitId,
          initialUnits: initialState.initialUnits,
          remainingUnits: initialState.remainingUnits,
          successfulDays: initialState.successfulDays,
          relapseCount: initialState.relapseCount,
          startDate,
          timezone: input.timezone,
          terrainSeed,
          status: initialState.status,
          completedAt: null,
        })
        .returning();

      // Update profile timezone & reminder preferences
      await tx
        .update(profiles)
        .set({
          timezone: input.timezone,
          reminderEnabled: input.reminderEnabled ?? false,
          reminderTime: input.reminderTime ?? '20:00',
          updatedAt: now,
        })
        .where(eq(profiles.id, uid));

      return mapChallengeRow(challengeRow, habitRow);
    });
  } catch (error) {
    console.error('Database transaction failed in createChallengeForUser:', error);
    throw new DomainOperationError(
      'DB_ERROR',
      'Failed to create challenge.',
      500,
      error,
    );
  }
}

/**
 * Ensures the account has an initial seeded 66-unit challenge
 * ready for immediate exploration and acceptance testing.
 */
export async function ensureDemoSeededChallenge(
  uid: string,
  resetToFresh66 = false,
  dbClient: MountainDatabase | null = defaultDb,
): Promise<ChallengeRecord> {
  if (!dbClient) {
    return edgeEnsureDemoSeededChallenge(uid, resetToFresh66);
  }
  const existing = await listUserChallenges(uid, dbClient);
  if (existing.length > 0 && !resetToFresh66) {
    return existing[0];
  }

  try {
    return await dbClient.transaction(async (tx) => {
      if (resetToFresh66) {
        await tx.delete(challenges).where(eq(challenges.userId, uid));
        await tx.delete(habits).where(eq(habits.userId, uid));
      }

      const habitId = globalThis.crypto.randomUUID();
      const challengeId = globalThis.crypto.randomUUID();
      const timezone = 'Asia/Kolkata';
      const todayLocal = getLocalDateString(new Date(), timezone);
      // Start 4 days ago so calendar demonstrates previous days
      const startDate = addDaysToLocalDate(todayLocal, -4);
      const terrainSeed = 'mtn66-demo-everest-ridge';

      const [habitRow] = await tx
        .insert(habits)
        .values({
          id: habitId,
          userId: uid,
          name: 'Digital Sunset & Mindful Evening',
          description:
            'Disconnect from work feeds and distracting screens 60 minutes before sleep.',
          successCriteria:
            'No doomscrolling or work messages after 10:00 PM local time.',
        })
        .returning();

      const [challengeRow] = await tx
        .insert(challenges)
        .values({
          id: challengeId,
          userId: uid,
          habitId,
          initialUnits: INITIAL_MOUNTAIN_UNITS,
          remainingUnits: INITIAL_MOUNTAIN_UNITS,
          successfulDays: 0,
          relapseCount: 0,
          startDate,
          timezone,
          terrainSeed,
          status: 'active',
          completedAt: null,
        })
        .returning();

      return mapChallengeRow(challengeRow, habitRow);
    });
  } catch (error) {
    console.error('Failed to seed demo challenge:', error);
    throw new DomainOperationError(
      'DB_ERROR',
      'Failed to seed demo challenge.',
      500,
      error,
    );
  }
}

/**
 * Seeds consecutive previous days' streak history (`today - daysCount` ... `today - 1`)
 * into PostgreSQL (or edge fallback store) for the specified challenge, skipping any day
 * that already has a recorded check-in.
 */
export async function seedPreviousDaysStreakForChallenge(
  params: {
    uid: string;
    challengeId: string;
    daysCount?: number;
  },
  dbClient: MountainDatabase | null = defaultDb,
): Promise<ChallengeRecord> {
  if (!dbClient) {
    return edgeSeedPreviousDaysStreak(params);
  }

  const found = await dbClient
    .select({
      challenge: challenges,
      habit: habits,
    })
    .from(challenges)
    .innerJoin(habits, eq(challenges.habitId, habits.id))
    .where(
      and(
        eq(challenges.id, params.challengeId),
        eq(challenges.userId, params.uid),
      ),
    );

  if (found.length === 0) {
    throw new DomainOperationError(
      'NOT_FOUND',
      'Challenge not found or access denied.',
      404,
    );
  }

  const currentChallenge = found[0].challenge;
  const count = Math.min(Math.max(params.daysCount ?? 3, 1), 10);
  const todayLocal = getLocalDateString(new Date(), currentChallenge.timezone);
  const earliestNeededStart = addDaysToLocalDate(todayLocal, -(count + 1));

  if (compareLocalDates(currentChallenge.startDate, earliestNeededStart) > 0) {
    await dbClient
      .update(challenges)
      .set({
        startDate: earliestNeededStart,
        updatedAt: new Date(),
      })
      .where(eq(challenges.id, currentChallenge.id));
  }

  const existingCheckins = await dbClient
    .select()
    .from(dailyCheckins)
    .where(
      and(
        eq(dailyCheckins.challengeId, currentChallenge.id),
        eq(dailyCheckins.userId, params.uid),
      ),
    );
  const existingDates = new Set(existingCheckins.map((c) => c.localDate));

  let latestChallenge = mapChallengeRow(currentChallenge, found[0].habit);

  for (let offset = count; offset >= 1; offset--) {
    const targetDate = addDaysToLocalDate(todayLocal, -offset);
    if (!existingDates.has(targetDate) && latestChallenge.status === 'active') {
      const noteIndex = (count - offset) % DEFAULT_PREVIOUS_STREAK_NOTES.length;
      const outcome = await submitAtomicCheckin(
        {
          uid: params.uid,
          challengeId: currentChallenge.id,
          result: 'success',
          requestedLocalDate: targetDate,
          note: DEFAULT_PREVIOUS_STREAK_NOTES[noteIndex],
        },
        dbClient,
      );
      latestChallenge = outcome.challenge;
    }
  }

  return latestChallenge;
}

/**
 * Reconciles a client's locally cached challenges & daily check-in history with the server
 * so that refreshing the page after a stateless edge isolate recycle preserves 100% of
 * previous days' streak history.
 */
export async function syncClientHistorySnapshot(
  params: {
    uid: string;
    challenges: ChallengeRecord[];
    checkins: DailyCheckinRecord[];
  },
  dbClient: MountainDatabase | null = defaultDb,
): Promise<void> {
  if (!dbClient) {
    edgeSyncClientHistorySnapshot(params);
    return;
  }

  for (const ch of params.challenges) {
    if (!ch || !ch.id) continue;
    const existing = await dbClient
      .select()
      .from(challenges)
      .where(and(eq(challenges.id, ch.id), eq(challenges.userId, params.uid)));

    if (existing.length === 0) {
      const habitId = ch.habit?.id || ch.habitId || globalThis.crypto.randomUUID();
      await dbClient
        .insert(habits)
        .values({
          id: habitId,
          userId: params.uid,
          name: ch.habit?.name || 'Digital Sunset & Mindful Evening',
          description: ch.habit?.description || null,
          successCriteria:
            ch.habit?.successCriteria ||
            'Consistent daily progress toward the 66-unit valley.',
        })
        .onConflictDoNothing();

      await dbClient
        .insert(challenges)
        .values({
          id: ch.id,
          userId: params.uid,
          habitId,
          initialUnits: ch.initialUnits || INITIAL_MOUNTAIN_UNITS,
          remainingUnits: ch.initialUnits || INITIAL_MOUNTAIN_UNITS,
          successfulDays: 0,
          relapseCount: 0,
          startDate: ch.startDate,
          timezone: ch.timezone || 'Asia/Kolkata',
          terrainSeed: ch.terrainSeed || 'mtn66-demo-everest-ridge',
          status: 'active',
          completedAt: null,
        })
        .onConflictDoNothing();
    }
  }

  const sortedCheckins = [...params.checkins].sort((a, b) =>
    a.localDate < b.localDate ? -1 : 1,
  );
  for (const ci of sortedCheckins) {
    if (!ci || !ci.challengeId || !ci.localDate) continue;
    const existing = await dbClient
      .select()
      .from(dailyCheckins)
      .where(
        and(
          eq(dailyCheckins.challengeId, ci.challengeId),
          eq(dailyCheckins.userId, params.uid),
          eq(dailyCheckins.localDate, ci.localDate),
        ),
      );
    if (existing.length === 0) {
      try {
        await submitAtomicCheckin(
          {
            uid: params.uid,
            challengeId: ci.challengeId,
            result: ci.result,
            requestedLocalDate: ci.localDate,
            note: ci.note || undefined,
          },
          dbClient,
        );
      } catch {
        // Ignore duplicate or completed conflicts during snapshot sync
      }
    }
  }
}

/**
 * Fetches a single challenge with its check-ins, achievements, and corrections,
 * strictly enforcing that `challenge.userId === uid`.
 */
export async function getChallengeDetailForUser(
  uid: string,
  challengeId: string,
  dbClient: MountainDatabase | null = defaultDb,
): Promise<{
  challenge: ChallengeRecord;
  checkins: DailyCheckinRecord[];
  achievements: AchievementRecord[];
  corrections: CheckinCorrectionRecord[];
  todayLocalDate: string;
  todayCheckin: DailyCheckinRecord | null;
  analytics: ChallengeAnalyticsSummary;
}> {
  if (!dbClient) {
    return edgeGetChallengeDetailForUser(uid, challengeId);
  }
  try {
    const rows = await dbClient
      .select({
        challenge: challenges,
        habit: habits,
      })
      .from(challenges)
      .innerJoin(habits, eq(challenges.habitId, habits.id))
      .where(and(eq(challenges.id, challengeId), eq(challenges.userId, uid)));

    if (rows.length === 0) {
      throw new DomainOperationError(
        'NOT_FOUND',
        'Challenge not found or you do not have permission to view it.',
        404,
      );
    }

    const challenge = mapChallengeRow(rows[0].challenge, rows[0].habit);

    const checkinRows = await dbClient
      .select()
      .from(dailyCheckins)
      .where(
        and(
          eq(dailyCheckins.challengeId, challengeId),
          eq(dailyCheckins.userId, uid),
        ),
      )
      .orderBy(asc(dailyCheckins.localDate));

    const checkins = checkinRows.map(mapCheckinRow);

    const achievementRows = await dbClient
      .select()
      .from(achievements)
      .where(
        and(
          eq(achievements.challengeId, challengeId),
          eq(achievements.userId, uid),
        ),
      )
      .orderBy(asc(achievements.unlockedAt));

    const mappedAchievements: AchievementRecord[] = achievementRows.map((a) => ({
      id: a.id,
      userId: a.userId,
      challengeId: a.challengeId,
      achievementType: a.achievementType,
      unlockedAt: a.unlockedAt.toISOString(),
    }));

    const correctionRows = await dbClient
      .select()
      .from(checkinCorrections)
      .where(
        and(
          eq(checkinCorrections.challengeId, challengeId),
          eq(checkinCorrections.userId, uid),
        ),
      )
      .orderBy(desc(checkinCorrections.createdAt));

    const mappedCorrections: CheckinCorrectionRecord[] = correctionRows.map(
      (c) => ({
        id: c.id,
        checkinId: c.checkinId,
        challengeId: c.challengeId,
        userId: c.userId,
        localDate: c.localDate,
        previousResult: c.previousResult as CheckinResult,
        newResult: c.newResult as CheckinResult,
        reason: c.reason,
        createdAt: c.createdAt.toISOString(),
      }),
    );

    const todayLocalDate = getLocalDateString(new Date(), challenge.timezone);
    const todayCheckin =
      checkins.find((c) => c.localDate === todayLocalDate) || null;

    const analytics = buildChallengeAnalytics({
      challengeId: challenge.id,
      startDate: challenge.startDate,
      initialUnits: challenge.initialUnits,
      remainingUnits: challenge.remainingUnits,
      successfulDays: challenge.successfulDays,
      relapseCount: challenge.relapseCount,
      checkins,
      todayLocalDate,
    });

    return {
      challenge,
      checkins,
      achievements: mappedAchievements,
      corrections: mappedCorrections,
      todayLocalDate,
      todayCheckin,
      analytics,
    };
  } catch (error) {
    if (error instanceof DomainOperationError) throw error;
    console.error('Database query failed in getChallengeDetailForUser:', error);
    throw new DomainOperationError(
      'DB_ERROR',
      'Failed to load challenge details.',
      500,
      error,
    );
  }
}

/**
 * Atomic Server-Side PostgreSQL Check-in Transaction:
 * 1. Verifies challenge belongs to authenticated caller (`uid`).
 * 2. Verifies challenge is `active`.
 * 3. Determines/validates local date in challenge timezone and rejects future dates.
 * 4. Derives `units_delta` exclusively on the server (`-1` for success, `+1` for relapse).
 * 5. Inserts the `daily_checkins` row (enforcing database-level UNIQUE(challenge_id, local_date)).
 * 6. Updates `remaining_units`, `successful_days`, `relapse_count`, and completion status atomically.
 * 7. Unlocks any eligible non-punitive achievement milestones.
 * 8. Rolls back all changes if any step fails.
 */
export async function submitAtomicCheckin(
  params: {
    uid: string;
    challengeId: string;
    result: CheckinResult;
    requestedLocalDate?: string;
    note?: string;
  },
  dbClient: MountainDatabase | null = defaultDb,
): Promise<{
  challenge: ChallengeRecord;
  checkin: DailyCheckinRecord;
  unlockedAchievements: string[];
}> {
  if (!dbClient) {
    return edgeSubmitAtomicCheckin(params);
  }
  try {
    return await dbClient.transaction(async (tx) => {
      // 1. Verify ownership
      const found = await tx
        .select({
          challenge: challenges,
          habit: habits,
        })
        .from(challenges)
        .innerJoin(habits, eq(challenges.habitId, habits.id))
        .where(
          and(
            eq(challenges.id, params.challengeId),
            eq(challenges.userId, params.uid),
          ),
        );

      if (found.length === 0) {
        throw new DomainOperationError(
          'NOT_FOUND',
          'Challenge not found or access denied.',
          404,
        );
      }

      const currentChallenge = found[0].challenge;
      const habitRow = found[0].habit;

      // 2. Verify active status
      if (currentChallenge.status !== 'active') {
        throw new DomainOperationError(
          'CHALLENGE_NOT_ACTIVE',
          'This challenge is completed or inactive and cannot receive new daily check-ins.',
          400,
        );
      }

      // 3. Validate local date against challenge IANA timezone
      const now = new Date();
      const todayLocal = getLocalDateString(now, currentChallenge.timezone);
      const localDate = params.requestedLocalDate || todayLocal;

      if (!isValidLocalDateFormat(localDate)) {
        throw new DomainOperationError(
          'INVALID_LOCAL_DATE',
          'Local date must be in YYYY-MM-DD format.',
          400,
        );
      }

      if (isFutureLocalDate(localDate, currentChallenge.timezone, now)) {
        throw new DomainOperationError(
          'FUTURE_DATE_REJECTED',
          `Cannot submit a check-in for a future date (${localDate}). Current local date in ${currentChallenge.timezone} is ${todayLocal}.`,
          400,
        );
      }

      const existingCheckin = await tx
        .select()
        .from(dailyCheckins)
        .where(
          and(
            eq(dailyCheckins.challengeId, params.challengeId),
            eq(dailyCheckins.localDate, localDate),
          ),
        );

      if (existingCheckin.length > 0) {
        throw new DomainOperationError(
          'DUPLICATE_CHECKIN',
          `A check-in has already been recorded for ${localDate}. Only one final check-in is allowed per calendar day.`,
          409,
        );
      }

      // 4. Derive transition state & units_delta on server
      const { nextState, unitsDelta } = applyCheckinTransition(
        {
          initialUnits: currentChallenge.initialUnits,
          remainingUnits: currentChallenge.remainingUnits,
          successfulDays: currentChallenge.successfulDays,
          relapseCount: currentChallenge.relapseCount,
          status: currentChallenge.status as ChallengeRecord['status'],
          completedAt: currentChallenge.completedAt
            ? currentChallenge.completedAt.toISOString()
            : null,
        },
        params.result,
        now.toISOString(),
      );

      // 5. Insert check-in row (protected by DB unique index)
      const [insertedCheckin] = await tx
        .insert(dailyCheckins)
        .values({
          id: globalThis.crypto.randomUUID(),
          challengeId: params.challengeId,
          userId: params.uid,
          localDate,
          result: params.result,
          unitsDelta,
          note: params.note ? params.note.trim() : null,
        })
        .returning();

      // 6. Update challenge counters & remaining_units atomically
      const [updatedChallenge] = await tx
        .update(challenges)
        .set({
          remainingUnits: nextState.remainingUnits,
          successfulDays: nextState.successfulDays,
          relapseCount: nextState.relapseCount,
          status: nextState.status,
          completedAt: nextState.completedAt
            ? new Date(nextState.completedAt)
            : null,
          updatedAt: now,
        })
        .where(eq(challenges.id, params.challengeId))
        .returning();

      // 7. Unlock non-punitive achievement & 11-unit carved reward milestones
      const eligibleTypes = getEligibleAchievementTypes(
        nextState.successfulDays,
        nextState.remainingUnits,
        nextState.initialUnits,
      );
      for (const achType of eligibleTypes) {
        await tx
          .insert(achievements)
          .values({
            id: globalThis.crypto.randomUUID(),
            userId: params.uid,
            challengeId: params.challengeId,
            achievementType: achType,
          })
          .onConflictDoNothing();
      }

      return {
        challenge: mapChallengeRow(updatedChallenge, habitRow),
        checkin: mapCheckinRow(insertedCheckin),
        unlockedAchievements: eligibleTypes,
      };
    });
  } catch (error: unknown) {
    if (error instanceof DomainOperationError) {
      throw error;
    }
    const pgCode =
      typeof error === 'object' && error !== null && 'code' in error
        ? String((error as { code?: unknown }).code)
        : '';
    if (pgCode === '23505') {
      throw new DomainOperationError(
        'DUPLICATE_CHECKIN',
        'A check-in was already recorded for this date.',
        409,
        error,
      );
    }
    console.error('Database transaction failed in submitAtomicCheckin:', error);
    throw new DomainOperationError(
      'DB_ERROR',
      'Could not complete daily check-in transaction. No changes were saved.',
      500,
      error,
    );
  }
}

/**
 * Transparent Check-in Correction Flow with Audit Trail (`checkin_corrections`).
 */
export async function correctExistingCheckin(
  params: {
    uid: string;
    challengeId: string;
    input: CorrectCheckinInput;
  },
  dbClient: MountainDatabase | null = defaultDb,
): Promise<{
  challenge: ChallengeRecord;
  checkin: DailyCheckinRecord;
  correction: CheckinCorrectionRecord;
}> {
  if (!dbClient) {
    return edgeCorrectExistingCheckin(params);
  }
  try {
    return await dbClient.transaction(async (tx) => {
      const found = await tx
        .select({
          challenge: challenges,
          habit: habits,
        })
        .from(challenges)
        .innerJoin(habits, eq(challenges.habitId, habits.id))
        .where(
          and(
            eq(challenges.id, params.challengeId),
            eq(challenges.userId, params.uid),
          ),
        );

      if (found.length === 0) {
        throw new DomainOperationError(
          'NOT_FOUND',
          'Challenge not found or access denied.',
          404,
        );
      }

      const challengeRow = found[0].challenge;
      const habitRow = found[0].habit;

      const existingRows = await tx
        .select()
        .from(dailyCheckins)
        .where(
          and(
            eq(dailyCheckins.challengeId, params.challengeId),
            eq(dailyCheckins.userId, params.uid),
            eq(dailyCheckins.localDate, params.input.localDate),
          ),
        );

      if (existingRows.length === 0) {
        throw new DomainOperationError(
          'NOT_FOUND',
          `No check-in exists on ${params.input.localDate} to correct.`,
          404,
        );
      }

      const existingCheckin = existingRows[0];
      const prevResult = existingCheckin.result as CheckinResult;
      const newResult = params.input.newResult;

      if (prevResult === newResult) {
        throw new DomainOperationError(
          'NO_CHANGE',
          `Check-in for ${params.input.localDate} is already marked as ${newResult}.`,
          400,
        );
      }

      let nextRemaining = challengeRow.remainingUnits;
      let nextSuccessful = challengeRow.successfulDays;
      let nextRelapses = challengeRow.relapseCount;

      if (prevResult === 'success' && newResult === 'relapse') {
        nextRemaining = challengeRow.remainingUnits + 2;
        nextSuccessful = Math.max(0, challengeRow.successfulDays - 1);
        nextRelapses = challengeRow.relapseCount + 1;
      } else if (prevResult === 'relapse' && newResult === 'success') {
        nextRemaining = Math.max(0, challengeRow.remainingUnits - 2);
        nextSuccessful = challengeRow.successfulDays + 1;
        nextRelapses = Math.max(0, challengeRow.relapseCount - 1);
      }

      const newDelta = deriveUnitsDelta(newResult);
      const now = new Date();
      const nextStatus = nextRemaining === 0 ? 'completed' : 'active';
      const nextCompletedAt = nextRemaining === 0 ? now : null;

      const [updatedCheckin] = await tx
        .update(dailyCheckins)
        .set({
          result: newResult,
          unitsDelta: newDelta,
        })
        .where(eq(dailyCheckins.id, existingCheckin.id))
        .returning();

      const [updatedChallenge] = await tx
        .update(challenges)
        .set({
          remainingUnits: nextRemaining,
          successfulDays: nextSuccessful,
          relapseCount: nextRelapses,
          status: nextStatus,
          completedAt: nextCompletedAt,
          updatedAt: now,
        })
        .where(eq(challenges.id, params.challengeId))
        .returning();

      const [correctionRow] = await tx
        .insert(checkinCorrections)
        .values({
          id: globalThis.crypto.randomUUID(),
          checkinId: existingCheckin.id,
          challengeId: params.challengeId,
          userId: params.uid,
          localDate: params.input.localDate,
          previousResult: prevResult,
          newResult,
          reason: params.input.reason,
        })
        .returning();

      const eligibleTypes = getEligibleAchievementTypes(
        nextSuccessful,
        nextRemaining,
        challengeRow.initialUnits,
      );
      for (const achType of eligibleTypes) {
        await tx
          .insert(achievements)
          .values({
            id: globalThis.crypto.randomUUID(),
            userId: params.uid,
            challengeId: params.challengeId,
            achievementType: achType,
          })
          .onConflictDoNothing();
      }

      return {
        challenge: mapChallengeRow(updatedChallenge, habitRow),
        checkin: mapCheckinRow(updatedCheckin),
        correction: {
          id: correctionRow.id,
          checkinId: correctionRow.checkinId,
          challengeId: correctionRow.challengeId,
          userId: correctionRow.userId,
          localDate: correctionRow.localDate,
          previousResult: correctionRow.previousResult as CheckinResult,
          newResult: correctionRow.newResult as CheckinResult,
          reason: correctionRow.reason,
          createdAt: correctionRow.createdAt.toISOString(),
        },
      };
    });
  } catch (error) {
    if (error instanceof DomainOperationError) throw error;
    console.error('Database transaction failed in correctExistingCheckin:', error);
    throw new DomainOperationError(
      'DB_ERROR',
      'Failed to process check-in correction.',
      500,
      error,
    );
  }
}

/**
 * Updates or adds a daily reflection journal note on an existing check-in record,
 * strictly enforcing user ownership.
 */
export async function updateCheckinJournalNote(
  params: {
    uid: string;
    challengeId: string;
    checkinId: string;
    note: string;
  },
  dbClient: MountainDatabase | null = defaultDb,
): Promise<DailyCheckinRecord> {
  if (!dbClient) {
    return edgeUpdateCheckinJournalNote(params);
  }
  try {
    const trimmed = params.note.trim();
    const updated = await dbClient
      .update(dailyCheckins)
      .set({
        note: trimmed.length > 0 ? trimmed : null,
      })
      .where(
        and(
          eq(dailyCheckins.id, params.checkinId),
          eq(dailyCheckins.challengeId, params.challengeId),
          eq(dailyCheckins.userId, params.uid),
        ),
      )
      .returning();

    if (updated.length === 0) {
      throw new DomainOperationError(
        'NOT_FOUND',
        'Check-in entry not found or access denied.',
        404,
      );
    }

    return mapCheckinRow(updated[0]);
  } catch (error) {
    if (error instanceof DomainOperationError) throw error;
    console.error('Database query failed in updateCheckinJournalNote:', error);
    throw new DomainOperationError(
      'DB_ERROR',
      'Failed to save reflection journal note.',
      500,
      error,
    );
  }
}

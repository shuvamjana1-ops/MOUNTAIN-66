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
  CorrectCheckinInput,
  CreateChallengeInput,
  UpdateProfileInput,
} from '../lib/validation/schemas.ts';
import {
  AchievementRecord,
  ChallengeAnalyticsSummary,
  ChallengeRecord,
  CheckinCorrectionRecord,
  CheckinResult,
  DailyCheckinRecord,
  UserProfile,
} from '../types/mountain.ts';
import { DomainOperationError } from './mountain-repository.ts';

interface EdgeStoreState {
  profiles: Map<string, UserProfile>;
  challenges: Map<string, ChallengeRecord>;
  checkins: Map<string, DailyCheckinRecord>;
  achievements: Map<string, AchievementRecord>;
  corrections: Map<string, CheckinCorrectionRecord>;
}

let edgeStore: EdgeStoreState | null = null;

function getEdgeStore(): EdgeStoreState {
  if (!edgeStore) {
    edgeStore = {
      profiles: new Map(),
      challenges: new Map(),
      checkins: new Map(),
      achievements: new Map(),
      corrections: new Map(),
    };
  }
  return edgeStore;
}

const DEFAULT_PREVIOUS_STREAK_NOTES: ReadonlyArray<string> = [
  'Day 1 of streak: Set clear evening boundary and stayed focused on the 66-unit goal.',
  'Day 2 of streak: Replaced evening screen habit with a 20-minute walk and reading.',
  'Day 3 of streak: Felt much calmer at night; momentum is building steadily.',
  'Day 4 of streak: Kept the routine consistent even after a busy afternoon.',
  'Day 5 of streak: Prepared environment early so staying on track felt effortless.',
];

export function edgeEnsureUserProfile(params: {
  uid: string;
  email: string;
  displayName: string;
  isDemo?: boolean;
}): UserProfile {
  const store = getEdgeStore();
  const existing = store.profiles.get(params.uid);
  if (existing) {
    return { ...existing, isDemo: params.isDemo };
  }
  const created: UserProfile = {
    id: params.uid,
    email: params.email,
    displayName: params.displayName,
    timezone: 'Asia/Kolkata',
    reminderEnabled: false,
    reminderTime: '20:00',
    isDemo: params.isDemo,
  };
  store.profiles.set(params.uid, created);
  return created;
}

export function edgeUpdateUserProfile(
  uid: string,
  input: UpdateProfileInput,
  isDemo = false,
): UserProfile {
  const store = getEdgeStore();
  const existing = store.profiles.get(uid);
  if (!existing) {
    throw new DomainOperationError('NOT_FOUND', 'User profile not found.', 404);
  }
  const updated: UserProfile = {
    ...existing,
    displayName: input.displayName,
    timezone: input.timezone,
    reminderEnabled: input.reminderEnabled,
    reminderTime: input.reminderTime,
    isDemo,
  };
  store.profiles.set(uid, updated);
  return updated;
}

export function edgeDeleteUserAccountData(uid: string): void {
  const store = getEdgeStore();
  store.profiles.delete(uid);
  for (const [id, c] of store.challenges.entries()) {
    if (c.userId === uid) store.challenges.delete(id);
  }
  for (const [id, ci] of store.checkins.entries()) {
    if (ci.userId === uid) store.checkins.delete(id);
  }
  for (const [id, ach] of store.achievements.entries()) {
    if (ach.userId === uid) store.achievements.delete(id);
  }
  for (const [id, corr] of store.corrections.entries()) {
    if (corr.userId === uid) store.corrections.delete(id);
  }
}

export function edgeListUserChallenges(uid: string): ChallengeRecord[] {
  const store = getEdgeStore();
  return Array.from(store.challenges.values())
    .filter((c) => c.userId === uid)
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
}

export function edgeCreateChallengeForUser(
  uid: string,
  input: CreateChallengeInput,
): ChallengeRecord {
  const store = getEdgeStore();
  const habitId = globalThis.crypto.randomUUID();
  const challengeId = globalThis.crypto.randomUUID();
  const nowIso = new Date().toISOString();
  const todayLocal = getLocalDateString(new Date(), input.timezone);
  const initialState = createInitialChallengeState();
  const terrainSeed = `mtn66-${challengeId.slice(0, 8)}-${Date.now().toString(36)}`;
  const startDate = input.seedHistoricalDemo
    ? addDaysToLocalDate(todayLocal, -5)
    : todayLocal;

  const challenge: ChallengeRecord = {
    id: challengeId,
    userId: uid,
    habitId,
    initialUnits: initialState.initialUnits,
    remainingUnits: initialState.remainingUnits,
    successfulDays: initialState.successfulDays,
    relapseCount: initialState.relapseCount,
    startDate,
    timezone: input.timezone,
    terrainSeed,
    status: initialState.status,
    completedAt: null,
    createdAt: nowIso,
    updatedAt: nowIso,
    habit: {
      id: habitId,
      userId: uid,
      name: input.name,
      description: input.description || null,
      successCriteria: input.successCriteria,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  };

  store.challenges.set(challengeId, challenge);

  const existingProfile = store.profiles.get(uid);
  if (existingProfile) {
    store.profiles.set(uid, {
      ...existingProfile,
      timezone: input.timezone,
      reminderEnabled: input.reminderEnabled ?? false,
      reminderTime: input.reminderTime ?? '20:00',
    });
  }

  return challenge;
}

export function edgeEnsureDemoSeededChallenge(
  uid: string,
  resetToFresh66 = false,
): ChallengeRecord {
  const store = getEdgeStore();
  const existing = edgeListUserChallenges(uid);
  if (existing.length > 0 && !resetToFresh66) {
    return existing[0];
  }

  if (resetToFresh66) {
    for (const [id, c] of store.challenges.entries()) {
      if (c.userId === uid) store.challenges.delete(id);
    }
    for (const [id, ci] of store.checkins.entries()) {
      if (ci.userId === uid) store.checkins.delete(id);
    }
    for (const [id, ach] of store.achievements.entries()) {
      if (ach.userId === uid) store.achievements.delete(id);
    }
    for (const [id, corr] of store.corrections.entries()) {
      if (corr.userId === uid) store.corrections.delete(id);
    }
  }

  const habitId = globalThis.crypto.randomUUID();
  const challengeId = globalThis.crypto.randomUUID();
  const timezone = 'Asia/Kolkata';
  const nowIso = new Date().toISOString();
  const todayLocal = getLocalDateString(new Date(), timezone);
  const startDate = addDaysToLocalDate(todayLocal, -4);

  const challenge: ChallengeRecord = {
    id: challengeId,
    userId: uid,
    habitId,
    initialUnits: INITIAL_MOUNTAIN_UNITS,
    remainingUnits: INITIAL_MOUNTAIN_UNITS,
    successfulDays: 0,
    relapseCount: 0,
    startDate,
    timezone,
    terrainSeed: 'mtn66-demo-everest-ridge',
    status: 'active',
    completedAt: null,
    createdAt: nowIso,
    updatedAt: nowIso,
    habit: {
      id: habitId,
      userId: uid,
      name: 'Digital Sunset & Mindful Evening',
      description:
        'Disconnect from work feeds and distracting screens 60 minutes before sleep.',
      successCriteria:
        'No doomscrolling or work messages after 10:00 PM local time.',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  };

  store.challenges.set(challengeId, challenge);
  return challenge;
}

export function edgeSeedPreviousDaysStreak(params: {
  uid: string;
  challengeId: string;
  daysCount?: number;
}): ChallengeRecord {
  const store = getEdgeStore();
  const challenge = store.challenges.get(params.challengeId);
  if (!challenge || challenge.userId !== params.uid) {
    throw new DomainOperationError(
      'NOT_FOUND',
      'Challenge not found or access denied.',
      404,
    );
  }

  const count = Math.min(Math.max(params.daysCount ?? 3, 1), 10);
  const todayLocal = getLocalDateString(new Date(), challenge.timezone);
  const earliestNeededStart = addDaysToLocalDate(todayLocal, -(count + 1));

  if (compareLocalDates(challenge.startDate, earliestNeededStart) > 0) {
    challenge.startDate = earliestNeededStart;
    store.challenges.set(challenge.id, challenge);
  }

  // Seed consecutive previous days (today - count ... today - 1) if unlogged
  for (let offset = count; offset >= 1; offset--) {
    const targetDate = addDaysToLocalDate(todayLocal, -offset);
    const alreadyExists = Array.from(store.checkins.values()).some(
      (c) =>
        c.challengeId === challenge.id &&
        c.userId === params.uid &&
        c.localDate === targetDate,
    );
    if (!alreadyExists && store.challenges.get(challenge.id)?.status === 'active') {
      const noteIndex = (count - offset) % DEFAULT_PREVIOUS_STREAK_NOTES.length;
      edgeSubmitAtomicCheckin({
        uid: params.uid,
        challengeId: challenge.id,
        result: 'success',
        requestedLocalDate: targetDate,
        note: DEFAULT_PREVIOUS_STREAK_NOTES[noteIndex],
      });
    }
  }

  return store.challenges.get(challenge.id)!;
}

export function edgeSyncClientHistorySnapshot(params: {
  uid: string;
  challenges: ChallengeRecord[];
  checkins: DailyCheckinRecord[];
}): void {
  const store = getEdgeStore();
  for (const ch of params.challenges) {
    if (!ch || !ch.id) continue;
    const existing = store.challenges.get(ch.id);
    if (!existing) {
      store.challenges.set(ch.id, {
        ...ch,
        userId: params.uid,
        habit: ch.habit
          ? { ...ch.habit, userId: params.uid }
          : undefined,
      });
    }
  }

  const sortedCheckins = [...params.checkins].sort((a, b) =>
    a.localDate < b.localDate ? -1 : 1,
  );
  for (const ci of sortedCheckins) {
    if (!ci || !ci.challengeId || !ci.localDate) continue;
    const ch = store.challenges.get(ci.challengeId);
    if (!ch || ch.userId !== params.uid) continue;

    const duplicate = Array.from(store.checkins.values()).find(
      (existing) =>
        existing.challengeId === ci.challengeId &&
        existing.localDate === ci.localDate,
    );
    if (!duplicate) {
      store.checkins.set(ci.id || globalThis.crypto.randomUUID(), {
        ...ci,
        id: ci.id || globalThis.crypto.randomUUID(),
        userId: params.uid,
      });
    }
  }

  // Recompute challenge totals from all stored checkins for consistency
  for (const ch of store.challenges.values()) {
    if (ch.userId !== params.uid) continue;
    const chCheckins = Array.from(store.checkins.values())
      .filter((c) => c.challengeId === ch.id && c.userId === params.uid)
      .sort((a, b) => (a.localDate < b.localDate ? -1 : 1));
    if (chCheckins.length === 0) continue;

    let state = {
      ...createInitialChallengeState(),
      initialUnits: ch.initialUnits || INITIAL_MOUNTAIN_UNITS,
      remainingUnits: ch.initialUnits || INITIAL_MOUNTAIN_UNITS,
    };
    for (const c of chCheckins) {
      if (state.status === 'active') {
        state = applyCheckinTransition(state, c.result, c.createdAt).nextState;
      }
    }
    store.challenges.set(ch.id, {
      ...ch,
      remainingUnits: state.remainingUnits,
      successfulDays: state.successfulDays,
      relapseCount: state.relapseCount,
      status: state.status,
      completedAt: state.completedAt,
    });
  }
}

export function edgeGetChallengeDetailForUser(
  uid: string,
  challengeId: string,
): {
  challenge: ChallengeRecord;
  checkins: DailyCheckinRecord[];
  achievements: AchievementRecord[];
  corrections: CheckinCorrectionRecord[];
  todayLocalDate: string;
  todayCheckin: DailyCheckinRecord | null;
  analytics: ChallengeAnalyticsSummary;
} {
  const store = getEdgeStore();
  const challenge = store.challenges.get(challengeId);
  if (!challenge || challenge.userId !== uid) {
    throw new DomainOperationError(
      'NOT_FOUND',
      'Challenge not found or you do not have permission to view it.',
      404,
    );
  }

  const checkins = Array.from(store.checkins.values())
    .filter((c) => c.challengeId === challengeId && c.userId === uid)
    .sort((a, b) => (a.localDate < b.localDate ? -1 : 1));

  const achievements = Array.from(store.achievements.values())
    .filter((a) => a.challengeId === challengeId && a.userId === uid)
    .sort((a, b) => (a.unlockedAt < b.unlockedAt ? -1 : 1));

  const corrections = Array.from(store.corrections.values())
    .filter((c) => c.challengeId === challengeId && c.userId === uid)
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));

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
    achievements,
    corrections,
    todayLocalDate,
    todayCheckin,
    analytics,
  };
}

export function edgeSubmitAtomicCheckin(params: {
  uid: string;
  challengeId: string;
  result: CheckinResult;
  requestedLocalDate?: string;
  note?: string;
}): {
  challenge: ChallengeRecord;
  checkin: DailyCheckinRecord;
  unlockedAchievements: string[];
} {
  const store = getEdgeStore();
  const currentChallenge = store.challenges.get(params.challengeId);
  if (!currentChallenge || currentChallenge.userId !== params.uid) {
    throw new DomainOperationError(
      'NOT_FOUND',
      'Challenge not found or access denied.',
      404,
    );
  }

  if (currentChallenge.status !== 'active') {
    throw new DomainOperationError(
      'CHALLENGE_NOT_ACTIVE',
      'This challenge is completed or inactive and cannot receive new daily check-ins.',
      400,
    );
  }

  const now = new Date();
  const nowIso = now.toISOString();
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

  const duplicate = Array.from(store.checkins.values()).find(
    (c) => c.challengeId === params.challengeId && c.localDate === localDate,
  );
  if (duplicate) {
    throw new DomainOperationError(
      'DUPLICATE_CHECKIN',
      `A check-in has already been recorded for ${localDate}. Only one final check-in is allowed per calendar day.`,
      409,
    );
  }

  const { nextState, unitsDelta } = applyCheckinTransition(
    {
      initialUnits: currentChallenge.initialUnits,
      remainingUnits: currentChallenge.remainingUnits,
      successfulDays: currentChallenge.successfulDays,
      relapseCount: currentChallenge.relapseCount,
      status: currentChallenge.status,
      completedAt: currentChallenge.completedAt,
    },
    params.result,
    nowIso,
  );

  const checkin: DailyCheckinRecord = {
    id: globalThis.crypto.randomUUID(),
    challengeId: params.challengeId,
    userId: params.uid,
    localDate,
    result: params.result,
    unitsDelta,
    note: params.note ? params.note.trim() : null,
    createdAt: nowIso,
  };
  store.checkins.set(checkin.id, checkin);

  const updatedChallenge: ChallengeRecord = {
    ...currentChallenge,
    remainingUnits: nextState.remainingUnits,
    successfulDays: nextState.successfulDays,
    relapseCount: nextState.relapseCount,
    status: nextState.status,
    completedAt: nextState.completedAt,
    updatedAt: nowIso,
  };
  store.challenges.set(params.challengeId, updatedChallenge);

  const eligibleTypes = getEligibleAchievementTypes(
    nextState.successfulDays,
    nextState.remainingUnits,
    nextState.initialUnits,
  );
  for (const achType of eligibleTypes) {
    const key = `${params.challengeId}:${achType}`;
    if (!store.achievements.has(key)) {
      store.achievements.set(key, {
        id: globalThis.crypto.randomUUID(),
        userId: params.uid,
        challengeId: params.challengeId,
        achievementType: achType,
        unlockedAt: nowIso,
      });
    }
  }

  return {
    challenge: updatedChallenge,
    checkin,
    unlockedAchievements: eligibleTypes,
  };
}

export function edgeCorrectExistingCheckin(params: {
  uid: string;
  challengeId: string;
  input: CorrectCheckinInput;
}): {
  challenge: ChallengeRecord;
  checkin: DailyCheckinRecord;
  correction: CheckinCorrectionRecord;
} {
  const store = getEdgeStore();
  const challengeRow = store.challenges.get(params.challengeId);
  if (!challengeRow || challengeRow.userId !== params.uid) {
    throw new DomainOperationError(
      'NOT_FOUND',
      'Challenge not found or access denied.',
      404,
    );
  }

  const existingCheckin = Array.from(store.checkins.values()).find(
    (c) =>
      c.challengeId === params.challengeId &&
      c.userId === params.uid &&
      c.localDate === params.input.localDate,
  );

  if (!existingCheckin) {
    throw new DomainOperationError(
      'NOT_FOUND',
      `No check-in exists on ${params.input.localDate} to correct.`,
      404,
    );
  }

  const prevResult = existingCheckin.result;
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
  const nowIso = new Date().toISOString();
  const nextStatus = nextRemaining === 0 ? 'completed' : 'active';
  const nextCompletedAt = nextRemaining === 0 ? nowIso : null;

  const updatedCheckin: DailyCheckinRecord = {
    ...existingCheckin,
    result: newResult,
    unitsDelta: newDelta,
  };
  store.checkins.set(existingCheckin.id, updatedCheckin);

  const updatedChallenge: ChallengeRecord = {
    ...challengeRow,
    remainingUnits: nextRemaining,
    successfulDays: nextSuccessful,
    relapseCount: nextRelapses,
    status: nextStatus,
    completedAt: nextCompletedAt,
    updatedAt: nowIso,
  };
  store.challenges.set(params.challengeId, updatedChallenge);

  const correction: CheckinCorrectionRecord = {
    id: globalThis.crypto.randomUUID(),
    checkinId: existingCheckin.id,
    challengeId: params.challengeId,
    userId: params.uid,
    localDate: params.input.localDate,
    previousResult: prevResult,
    newResult,
    reason: params.input.reason,
    createdAt: nowIso,
  };
  store.corrections.set(correction.id, correction);

  const eligibleTypes = getEligibleAchievementTypes(
    nextSuccessful,
    nextRemaining,
    challengeRow.initialUnits,
  );
  for (const achType of eligibleTypes) {
    const key = `${params.challengeId}:${achType}`;
    if (!store.achievements.has(key)) {
      store.achievements.set(key, {
        id: globalThis.crypto.randomUUID(),
        userId: params.uid,
        challengeId: params.challengeId,
        achievementType: achType,
        unlockedAt: nowIso,
      });
    }
  }

  return {
    challenge: updatedChallenge,
    checkin: updatedCheckin,
    correction,
  };
}

export function edgeUpdateCheckinJournalNote(params: {
  uid: string;
  challengeId: string;
  checkinId: string;
  note: string;
}): DailyCheckinRecord {
  const store = getEdgeStore();
  const existing = store.checkins.get(params.checkinId);
  if (
    !existing ||
    existing.challengeId !== params.challengeId ||
    existing.userId !== params.uid
  ) {
    throw new DomainOperationError(
      'NOT_FOUND',
      'Check-in entry not found or access denied.',
      404,
    );
  }

  const trimmed = params.note.trim();
  const updated: DailyCheckinRecord = {
    ...existing,
    note: trimmed.length > 0 ? trimmed : null,
  };
  store.checkins.set(existing.id, updated);
  return updated;
}

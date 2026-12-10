export type ChallengeStatus = 'active' | 'completed' | 'paused' | 'archived';
export type CheckinResult = 'success' | 'relapse';
export type DayCalendarStatus = 'success' | 'relapse' | 'missed' | 'future' | 'before_start';

export interface UserProfile {
  id: string;
  email: string;
  displayName: string;
  timezone: string;
  reminderEnabled: boolean;
  reminderTime: string;
  isDemo?: boolean;
}

export interface HabitRecord {
  id: string;
  userId: string;
  name: string;
  description: string | null;
  successCriteria: string;
  createdAt: string;
  updatedAt: string;
}

export interface ChallengeRecord {
  id: string;
  userId: string;
  habitId: string;
  initialUnits: number;
  remainingUnits: number;
  successfulDays: number;
  relapseCount: number;
  startDate: string; // YYYY-MM-DD
  timezone: string;
  terrainSeed: string;
  status: ChallengeStatus;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
  habit?: HabitRecord;
}

export interface DailyCheckinRecord {
  id: string;
  challengeId: string;
  userId: string;
  localDate: string; // YYYY-MM-DD
  result: CheckinResult;
  unitsDelta: -1 | 1;
  note: string | null;
  createdAt: string;
}

export interface AchievementRecord {
  id: string;
  userId: string;
  challengeId: string;
  achievementType: string;
  unlockedAt: string;
}

export interface CheckinCorrectionRecord {
  id: string;
  checkinId: string;
  challengeId: string;
  userId: string;
  localDate: string;
  previousResult: CheckinResult;
  newResult: CheckinResult;
  reason: string | null;
  createdAt: string;
}

export interface AchievementMilestoneDefinition {
  type: string;
  requiredSuccessfulDays?: number;
  requiredCarvedUnits?: number;
  stageNumber?: number;
  targetRemainingUnits?: number;
  requiresCompletion?: boolean;
  title: string;
  subtitle: string;
  measurementRule: string;
}

export interface ChallengeAnalyticsSummary {
  challengeId: string;
  successfulDays: number;
  relapseCount: number;
  remainingUnits: number;
  initialUnits: number;
  netUnitsRemoved: number;
  netProgressPercent: number;
  extraUnitsAboveInitial: number;
  calendarDurationDays: number;
  missedDaysCount: number;
  currentSuccessStreak: number;
  longestSuccessStreak: number;
  elevationTimeline: Array<{
    date: string;
    remainingUnits: number;
    result: CheckinResult | 'start' | 'missed';
    label: string;
  }>;
}

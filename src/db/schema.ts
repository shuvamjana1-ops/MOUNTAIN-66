import { relations } from 'drizzle-orm';
import {
  boolean,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const profiles = pgTable('profiles', {
  id: text('id').primaryKey(), // Firebase Auth UID or demo user UID
  email: text('email').notNull(),
  displayName: text('display_name').notNull(),
  timezone: text('timezone').notNull().default('Asia/Kolkata'),
  reminderEnabled: boolean('reminder_enabled').notNull().default(false),
  reminderTime: text('reminder_time').notNull().default('20:00'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const habits = pgTable(
  'habits',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => profiles.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    description: text('description'),
    successCriteria: text('success_criteria').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('habits_user_id_idx').on(table.userId)],
);

export const challenges = pgTable(
  'challenges',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => profiles.id, { onDelete: 'cascade' }),
    habitId: text('habit_id')
      .notNull()
      .references(() => habits.id, { onDelete: 'cascade' }),
    initialUnits: integer('initial_units').notNull().default(66),
    remainingUnits: integer('remaining_units').notNull().default(66),
    successfulDays: integer('successful_days').notNull().default(0),
    relapseCount: integer('relapse_count').notNull().default(0),
    startDate: text('start_date').notNull(), // YYYY-MM-DD in challenge timezone
    timezone: text('timezone').notNull(),
    terrainSeed: text('terrain_seed').notNull(),
    status: text('status').notNull().default('active'), // active | completed | paused | archived
    completedAt: timestamp('completed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('challenges_user_id_idx').on(table.userId),
    index('challenges_habit_id_idx').on(table.habitId),
  ],
);

export const dailyCheckins = pgTable(
  'daily_checkins',
  {
    id: text('id').primaryKey(),
    challengeId: text('challenge_id')
      .notNull()
      .references(() => challenges.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => profiles.id, { onDelete: 'cascade' }),
    localDate: text('local_date').notNull(), // YYYY-MM-DD
    result: text('result').notNull(), // 'success' | 'relapse'
    unitsDelta: integer('units_delta').notNull(), // -1 | 1
    note: text('note'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('daily_checkins_challenge_date_unique').on(
      table.challengeId,
      table.localDate,
    ),
    index('daily_checkins_user_id_idx').on(table.userId),
    index('daily_checkins_challenge_id_idx').on(table.challengeId),
  ],
);

export const achievements = pgTable(
  'achievements',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => profiles.id, { onDelete: 'cascade' }),
    challengeId: text('challenge_id')
      .notNull()
      .references(() => challenges.id, { onDelete: 'cascade' }),
    achievementType: text('achievement_type').notNull(),
    unlockedAt: timestamp('unlocked_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('achievements_challenge_type_unique').on(
      table.challengeId,
      table.achievementType,
    ),
    index('achievements_user_id_idx').on(table.userId),
  ],
);

export const checkinCorrections = pgTable(
  'checkin_corrections',
  {
    id: text('id').primaryKey(),
    checkinId: text('checkin_id').notNull(),
    challengeId: text('challenge_id')
      .notNull()
      .references(() => challenges.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => profiles.id, { onDelete: 'cascade' }),
    localDate: text('local_date').notNull(),
    previousResult: text('previous_result').notNull(),
    newResult: text('new_result').notNull(),
    reason: text('reason'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('checkin_corrections_challenge_id_idx').on(table.challengeId)],
);

export const profilesRelations = relations(profiles, ({ many }) => ({
  habits: many(habits),
  challenges: many(challenges),
  dailyCheckins: many(dailyCheckins),
  achievements: many(achievements),
}));

export const habitsRelations = relations(habits, ({ one, many }) => ({
  user: one(profiles, {
    fields: [habits.userId],
    references: [profiles.id],
  }),
  challenges: many(challenges),
}));

export const challengesRelations = relations(challenges, ({ one, many }) => ({
  user: one(profiles, {
    fields: [challenges.userId],
    references: [profiles.id],
  }),
  habit: one(habits, {
    fields: [challenges.habitId],
    references: [habits.id],
  }),
  checkins: many(dailyCheckins),
  achievements: many(achievements),
  corrections: many(checkinCorrections),
}));

export const dailyCheckinsRelations = relations(dailyCheckins, ({ one }) => ({
  challenge: one(challenges, {
    fields: [dailyCheckins.challengeId],
    references: [challenges.id],
  }),
  user: one(profiles, {
    fields: [dailyCheckins.userId],
    references: [profiles.id],
  }),
}));

export const achievementsRelations = relations(achievements, ({ one }) => ({
  challenge: one(challenges, {
    fields: [achievements.challengeId],
    references: [challenges.id],
  }),
  user: one(profiles, {
    fields: [achievements.userId],
    references: [profiles.id],
  }),
}));

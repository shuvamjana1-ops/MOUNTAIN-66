import { z } from 'zod';
import { isValidIanaTimezone, isValidLocalDateFormat } from '../dates/timezone.ts';

export const createChallengeSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Habit name must be at least 2 characters.')
    .max(80, 'Habit name must be 80 characters or fewer.'),
  description: z
    .string()
    .trim()
    .max(300, 'Description must be 300 characters or fewer.')
    .optional()
    .or(z.literal('')),
  successCriteria: z
    .string()
    .trim()
    .min(5, 'Please define clear criteria for what counts as a successful day.')
    .max(240, 'Success criteria must be 240 characters or fewer.'),
  timezone: z
    .string()
    .trim()
    .refine(isValidIanaTimezone, 'Please provide a valid IANA timezone (e.g., Asia/Kolkata).'),
  reminderEnabled: z.boolean().optional(),
  reminderTime: z
    .string()
    .regex(/^([01]\d|2[0-3]):([0-5]\d)$/, 'Reminder time must be in HH:MM format.')
    .optional(),
  seedHistoricalDemo: z.boolean().optional(),
});

export type CreateChallengeInput = z.infer<typeof createChallengeSchema>;

export const submitCheckinSchema = z.object({
  result: z.enum(['success', 'relapse']),
  localDate: z
    .string()
    .trim()
    .refine(isValidLocalDateFormat, 'Local date must be a valid YYYY-MM-DD date.')
    .optional(),
  note: z
    .string()
    .trim()
    .max(280, 'Reflection note must be 280 characters or fewer.')
    .optional()
    .or(z.literal('')),
});

export type SubmitCheckinInput = z.infer<typeof submitCheckinSchema>;

export const correctCheckinSchema = z.object({
  localDate: z
    .string()
    .trim()
    .refine(isValidLocalDateFormat, 'Local date must be a valid YYYY-MM-DD date.'),
  newResult: z.enum(['success', 'relapse']),
  reason: z
    .string()
    .trim()
    .min(3, 'Please provide a brief reason for the correction audit log.')
    .max(200, 'Reason must be 200 characters or fewer.'),
});

export type CorrectCheckinInput = z.infer<typeof correctCheckinSchema>;

export const updateProfileSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(2, 'Display name must be at least 2 characters.')
    .max(60, 'Display name must be 60 characters or fewer.'),
  timezone: z
    .string()
    .trim()
    .refine(isValidIanaTimezone, 'Please select a valid IANA timezone.'),
  reminderEnabled: z.boolean(),
  reminderTime: z
    .string()
    .regex(/^([01]\d|2[0-3]):([0-5]\d)$/, 'Reminder time must be in HH:MM format.'),
});

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;

export const updateJournalNoteSchema = z.object({
  note: z
    .string()
    .trim()
    .max(280, 'Reflection note must be 280 characters or fewer.'),
});

export type UpdateJournalNoteInput = z.infer<typeof updateJournalNoteSchema>;

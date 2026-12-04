import type { MemoryCategory, ReminderChannel, TimezoneOption } from '../../src/types.ts';

export const ALLOWED_CATEGORIES: readonly MemoryCategory[] = [
  'Milestones',
  'Travel',
  'Family',
  'Career',
  'Uncategorized',
];

export const ALLOWED_CHANNELS: readonly ReminderChannel[] = [
  'Email & in-app notification',
  'Email only',
  'In-app only',
];

export const ALLOWED_TIMEZONES: readonly TimezoneOption[] = ['Asia/Kolkata', 'UTC'];

export const ALLOWED_IMAGE_MIMES: Readonly<Record<string, string>> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

export const USER_ROLES = ['user', 'support', 'admin'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const USER_STATUSES = ['active', 'suspended', 'deletion_pending'] as const;
export type UserStatus = (typeof USER_STATUSES)[number];

export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
export const MEDIA_URL_TTL_MS = 15 * 60 * 1000;
export const PASSWORD_RESET_TTL_MS = 15 * 60 * 1000;
export const IDEMPOTENCY_TTL_MS = 24 * 60 * 60 * 1000;

export const DEMO_USER_ID = 'usr_rohan_sharma';
export const DEMO_USER_EMAIL = 'rohan.sharma@lifevault.in';

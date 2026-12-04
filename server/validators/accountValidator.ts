import type { Request } from 'express';
import { ALLOWED_TIMEZONES } from '../constants/index.ts';
import { ValidationError } from '../utils/errors.ts';

export function validateProfilePatch(req: Request): void {
  const body = req.body ?? {};
  if (typeof body !== 'object' || Array.isArray(body)) {
    throw new ValidationError('INVALID_PAYLOAD', 'Invalid profile update payload.');
  }

  if (body.name !== undefined) {
    if (typeof body.name !== 'string' || body.name.trim().length < 2 || body.name.trim().length > 80) {
      throw new ValidationError('INVALID_NAME', 'Full name must be between 2 and 80 characters.');
    }
  }
  if (body.timezone !== undefined && !ALLOWED_TIMEZONES.includes(body.timezone)) {
    throw new ValidationError('INVALID_TIMEZONE', 'Unsupported timezone.');
  }
  if (body.language !== undefined && body.language !== 'en-IN' && body.language !== 'en-US') {
    throw new ValidationError('INVALID_LANGUAGE', 'Unsupported language.');
  }
  if (body.theme !== undefined && body.theme !== 'light' && body.theme !== 'dark') {
    throw new ValidationError('INVALID_THEME', 'Unsupported theme.');
  }
  for (const flag of ['notifyEmailReminders', 'notifyCapsuleUnlock', 'autoAnniversaryReminders']) {
    if (body[flag] !== undefined && typeof body[flag] !== 'boolean') {
      throw new ValidationError('INVALID_PREFERENCE', `${flag} must be a boolean.`);
    }
  }
}

export function validateDeleteAccount(req: Request): void {
  const { confirm } = req.body ?? {};
  if (confirm !== true) {
    throw new ValidationError('CONFIRMATION_REQUIRED', 'Explicit confirmation is required.');
  }
}

import type { Request } from 'express';
import { isValidIsoDate, isValidTimeHHMM } from '../utils/datetime.ts';
import { ValidationError } from '../utils/errors.ts';

export function validateCreateCapsule(req: Request): void {
  const { title, letter, unlockDate, unlockTime, timezone } = req.body ?? {};
  if (typeof title !== 'string' || title.trim().length === 0 || title.trim().length > 160) {
    throw new ValidationError('INVALID_TITLE', 'Capsule title is required.');
  }
  if (typeof letter !== 'string' || letter.trim().length === 0 || letter.trim().length > 20_000) {
    throw new ValidationError('INVALID_LETTER', 'Future-self letter cannot be empty.');
  }
  if (!isValidIsoDate(unlockDate)) {
    throw new ValidationError('INVALID_DATE', 'Please choose a valid unlock date.');
  }
  const timeVal = unlockTime === undefined || unlockTime === '' ? '09:00' : unlockTime;
  if (!isValidTimeHHMM(timeVal)) {
    throw new ValidationError('INVALID_TIME', 'Please choose a valid unlock time (HH:MM).');
  }
  if (timezone !== undefined && timezone !== 'IST' && timezone !== 'UTC') {
    throw new ValidationError('INVALID_TIMEZONE', 'Timezone must be IST or UTC.');
  }
}

import type { Request } from 'express';
import type { ReminderChannel } from '../../src/types.ts';
import { ALLOWED_CHANNELS } from '../constants/index.ts';
import { isValidIsoDate, isValidTimeHHMM } from '../utils/datetime.ts';
import { ValidationError } from '../utils/errors.ts';

export function validateCreateReminder(req: Request): void {
  const { title, date, time, timezone, channel } = req.body ?? {};
  if (typeof title !== 'string' || title.trim().length === 0 || title.trim().length > 160) {
    throw new ValidationError('INVALID_TITLE', 'Reminder title is required.');
  }
  if (!isValidIsoDate(date)) {
    throw new ValidationError('INVALID_DATE', 'Please choose a valid reminder date.');
  }
  if (time !== undefined && time !== '' && !isValidTimeHHMM(time)) {
    throw new ValidationError('INVALID_TIME', 'Please choose a valid reminder time (HH:MM).');
  }
  if (timezone !== undefined && timezone !== 'IST' && timezone !== 'UTC') {
    throw new ValidationError('INVALID_TIMEZONE', 'Timezone must be IST or UTC.');
  }
  if (
    channel !== undefined &&
    (typeof channel !== 'string' || !ALLOWED_CHANNELS.includes(channel as ReminderChannel))
  ) {
    throw new ValidationError('INVALID_CHANNEL', 'Unsupported notification channel.');
  }
}

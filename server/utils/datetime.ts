import type { CapsuleTimezone } from '../../src/types.ts';

export function isValidIsoDate(val: unknown): val is string {
  if (typeof val !== 'string') return false;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(val)) return false;
  const [y, m, d] = val.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export function isValidTimeHHMM(val: unknown): val is string {
  if (typeof val !== 'string') return false;
  if (!/^\d{2}:\d{2}$/.test(val)) return false;
  const [h, m] = val.split(':').map(Number);
  return h >= 0 && h <= 23 && m >= 0 && m <= 59;
}

export function localDateTimeToUtcDate(dateStr: string, timeStr: string, tz: CapsuleTimezone): Date {
  const offset = tz === 'IST' ? '+05:30' : 'Z';
  return new Date(`${dateStr}T${timeStr}:00${offset}`);
}

export function localDateTimeToUtcIso(dateStr: string, timeStr: string, tz: CapsuleTimezone): string {
  return localDateTimeToUtcDate(dateStr, timeStr, tz).toISOString();
}

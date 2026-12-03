import type { CapsuleTimezone, TimezoneOption } from '../types.ts';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function formatIsoDate(dateStr: string | null): string {
  if (!dateStr) return 'Undated';
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return dateStr;
  const [y, m, d] = parts;
  const day = String(d).padStart(2, '0');
  const mon = MONTHS[m - 1] ?? 'Jan';
  return `${day} ${mon} ${y}`;
}

export function formatUtcInstant(isoStr: string, tz: TimezoneOption | CapsuleTimezone = 'Asia/Kolkata'): string {
  const dt = new Date(isoStr);
  if (Number.isNaN(dt.getTime())) return isoStr;

  const isIst = tz === 'Asia/Kolkata' || tz === 'IST';
  const offsetMinutes = isIst ? 330 : 0;
  const shifted = new Date(dt.getTime() + offsetMinutes * 60_000);

  const day = String(shifted.getUTCDate()).padStart(2, '0');
  const mon = MONTHS[shifted.getUTCMonth()] ?? 'Jan';
  const year = shifted.getUTCFullYear();
  const hh = String(shifted.getUTCHours()).padStart(2, '0');
  const mm = String(shifted.getUTCMinutes()).padStart(2, '0');
  const label = isIst ? 'IST' : 'UTC';

  return `${day} ${mon} ${year} · ${hh}:${mm} ${label}`;
}

export function formatUtcDateOnly(isoStr: string, tz: TimezoneOption | CapsuleTimezone = 'Asia/Kolkata'): string {
  const dt = new Date(isoStr);
  if (Number.isNaN(dt.getTime())) return isoStr;
  const isIst = tz === 'Asia/Kolkata' || tz === 'IST';
  const shifted = new Date(dt.getTime() + (isIst ? 330 : 0) * 60_000);
  const day = String(shifted.getUTCDate()).padStart(2, '0');
  const mon = MONTHS[shifted.getUTCMonth()] ?? 'Jan';
  const year = shifted.getUTCFullYear();
  return `${day} ${mon} ${year}`;
}

export function getGreeting(name: string): string {
  const firstName = name.trim().split(/\s+/)[0] || 'there';
  const hour = new Date().getHours();
  if (hour < 12) return `Good morning, ${firstName}.`;
  if (hour < 17) return `Good afternoon, ${firstName}.`;
  return `Good evening, ${firstName}.`;
}

export function daysUntilDate(dateStr: string): number {
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return 0;
  const now = new Date();
  const todayUtc = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const targetUtc = Date.UTC(y, m - 1, d);
  return Math.round((targetUtc - todayUtc) / (1000 * 60 * 60 * 24));
}

export function formatReminderCountdown(dateStr: string): string {
  const diff = daysUntilDate(dateStr);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  if (diff > 1 && diff <= 60) return `In ${diff} days`;
  if (diff < 0) return `${Math.abs(diff)} days ago`;
  return 'Scheduled';
}

export function todayIsoLocal(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function sealedDurationDays(sealedAtUtc: string, unlockAtUtc: string): number {
  const diff = Date.parse(unlockAtUtc) - Date.parse(sealedAtUtc);
  return Math.max(1, Math.round(diff / (1000 * 60 * 60 * 24)));
}

export function isSafeImageUrl(url: string): boolean {
  if (!url) return false;
  return url.startsWith('/api/media/') || url.startsWith('https://') || url.startsWith('blob:');
}

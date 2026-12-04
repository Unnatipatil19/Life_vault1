import crypto from 'crypto';
import { config } from '../config/env.ts';
import { MEDIA_URL_TTL_MS } from '../constants/index.ts';

export function hashPassword(password: string, existingSalt?: string): { hash: string; salt: string } {
  const salt = existingSalt ?? crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { hash, salt };
}

export function verifyPassword(password: string, hash: string, salt: string): boolean {
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  const a = Buffer.from(derived, 'hex');
  const b = Buffer.from(hash, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function hashOpaqueToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export function signSessionToken(sessionId: string, userId: string): string {
  const payload = `${sessionId}.${userId}`;
  const sig = crypto.createHmac('sha256', config.sessionSecret).update(payload).digest('hex');
  return `${payload}.${sig}`;
}

export function verifySessionToken(token: string): { sessionId: string; userId: string } | null {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [sessionId, userId, sig] = parts;
  if (!sessionId || !userId || !sig) return null;
  const expected = crypto
    .createHmac('sha256', config.sessionSecret)
    .update(`${sessionId}.${userId}`)
    .digest('hex');
  const a = Buffer.from(sig, 'hex');
  const b = Buffer.from(expected, 'hex');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  return { sessionId, userId };
}

export function signMediaAccess(mediaId: string, ownerId: string, ttlMs = MEDIA_URL_TTL_MS): string {
  const exp = Date.now() + ttlMs;
  const data = `${mediaId}.${ownerId}.${exp}`;
  const sig = crypto.createHmac('sha256', config.sessionSecret).update(data).digest('hex');
  return `/api/media/${encodeURIComponent(mediaId)}?uid=${encodeURIComponent(ownerId)}&exp=${exp}&sig=${sig}`;
}

export function verifyMediaSignature(mediaId: string, uid: string, expStr: string, sig: string): boolean {
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || Date.now() > exp) return false;
  const expected = crypto
    .createHmac('sha256', config.sessionSecret)
    .update(`${mediaId}.${uid}.${exp}`)
    .digest('hex');
  const a = Buffer.from(sig, 'hex');
  const b = Buffer.from(expected, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function hasValidImageSignature(buffer: Buffer, mimeType: string): boolean {
  if (buffer.length < 12) return false;
  if (mimeType === 'image/jpeg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (mimeType === 'image/png') {
    return (
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47 &&
      buffer[4] === 0x0d &&
      buffer[5] === 0x0a &&
      buffer[6] === 0x1a &&
      buffer[7] === 0x0a
    );
  }
  if (mimeType === 'image/webp') {
    return (
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  return false;
}

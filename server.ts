import crypto from 'crypto';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import multer from 'multer';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import {
  ALLOWED_CATEGORIES,
  ALLOWED_CHANNELS,
  DATA_DIR,
  UPLOADS_DIR,
  store,
  verifyMediaSignature,
  verifyPassword,
  verifySessionToken,
} from './server/store.ts';
import type { CapsuleTimezone, MemoryCategory, ReminderChannel, UserProfile } from './src/types.ts';

dotenv.config();

interface AuthedRequest extends Request {
  user?: UserProfile;
  sessionId?: string;
}

const PORT = Number(process.env.PORT) || 3000;
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB

const ALLOWED_IMAGE_MIMES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

function hasValidImageSignature(buffer: Buffer, mimeType: string): boolean {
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

// Simple in-memory rate limiter for auth routes
const authAttempts = new Map<string, { count: number; resetAt: number }>();
function checkRateLimit(key: string, maxAttempts = 20, windowMs = 60_000): boolean {
  const now = Date.now();
  const entry = authAttempts.get(key);
  if (!entry || now > entry.resetAt) {
    authAttempts.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  entry.count += 1;
  return entry.count <= maxAttempts;
}

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  return header.slice('Bearer '.length).trim() || null;
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'UNAUTHORIZED', message: 'Authentication required.' });
    return;
  }
  const parsed = verifySessionToken(token);
  const user = store.validateSession(token);
  if (!parsed || !user) {
    res.status(401).json({ error: 'SESSION_EXPIRED', message: 'Session is invalid or expired.' });
    return;
  }
  req.user = user;
  req.sessionId = parsed.sessionId;
  next();
}

function isValidIsoDate(val: unknown): val is string {
  if (typeof val !== 'string') return false;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(val)) return false;
  const [y, m, d] = val.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

function isValidTimeHHMM(val: unknown): val is string {
  if (typeof val !== 'string') return false;
  if (!/^\d{2}:\d{2}$/.test(val)) return false;
  const [h, m] = val.split(':').map(Number);
  return h >= 0 && h <= 23 && m >= 0 && m <= 59;
}

function localDateTimeToUtcIso(dateStr: string, timeStr: string, tz: CapsuleTimezone): string {
  const offset = tz === 'IST' ? '+05:30' : 'Z';
  const isoInput = `${dateStr}T${timeStr}:00${offset}`;
  return new Date(isoInput).toISOString();
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_UPLOAD_BYTES, files: 1 },
});

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '1mb' }));

  // Health endpoint
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, serverTimeUtc: new Date().toISOString() });
  });

  // Auth routes
  app.post('/api/auth/demo', (_req, res) => {
    const demoUser = store.getDemoUser();
    if (!demoUser) {
      res.status(404).json({ error: 'DEMO_UNAVAILABLE', message: 'Demo account is not available. Please register.' });
      return;
    }
    const { token, expiresAtUtc } = store.createSession(demoUser.id);
    store.recordAudit(demoUser.id, 'login_succeeded', 'user', demoUser.id, 'success', 'demo');
    res.json({
      token,
      expiresAtUtc,
      user: demoUser,
      stats: store.getArchiveStats(demoUser.id),
    });
  });

  app.post('/api/auth/register', (req, res) => {
    const ipKey = `reg:${req.ip ?? 'unknown'}`;
    if (!checkRateLimit(ipKey, 15, 60_000)) {
      res.status(429).json({ error: 'RATE_LIMITED', message: 'Too many registration attempts. Please wait a minute.' });
      return;
    }

    const { name, email, password } = req.body ?? {};
    if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 80) {
      res.status(400).json({ error: 'INVALID_NAME', message: 'Please enter your full name (2–80 characters).' });
      return;
    }
    if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      res.status(400).json({ error: 'INVALID_EMAIL', message: 'Please enter a valid email address.' });
      return;
    }
    if (typeof password !== 'string' || password.length < 8 || password.length > 128) {
      res.status(400).json({ error: 'INVALID_PASSWORD', message: 'Password must be between 8 and 128 characters.' });
      return;
    }

    try {
      const user = store.registerUser(name, email, password);
      const { token, expiresAtUtc } = store.createSession(user.id);
      res.status(201).json({
        token,
        expiresAtUtc,
        user,
        stats: store.getArchiveStats(user.id),
      });
    } catch (err) {
      if (err instanceof Error && err.message === 'EMAIL_EXISTS') {
        res.status(409).json({ error: 'EMAIL_EXISTS', message: 'Unable to create account with those details.' });
        return;
      }
      res.status(500).json({ error: 'INTERNAL_ERROR', message: 'Unable to register account right now.' });
    }
  });

  app.post('/api/auth/login', (req, res) => {
    const ipKey = `login:${req.ip ?? 'unknown'}`;
    if (!checkRateLimit(ipKey, 20, 60_000)) {
      res.status(429).json({ error: 'RATE_LIMITED', message: 'Too many sign-in attempts. Please wait a minute.' });
      return;
    }

    const { email, password } = req.body ?? {};
    if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) {
      res.status(400).json({ error: 'INVALID_CREDENTIALS', message: 'Email and password are required.' });
      return;
    }

    const userRecord = store.findUserByEmail(email);
    if (!userRecord || !verifyPassword(password, userRecord.passwordHash, userRecord.passwordSalt)) {
      store.recordAudit('anonymous', 'login_failed', 'user', email.trim().toLowerCase(), 'denied');
      res.status(401).json({ error: 'INVALID_CREDENTIALS', message: 'Invalid email or password.' });
      return;
    }

    const { token, expiresAtUtc } = store.createSession(userRecord.id);
    const publicUser = store.getUserById(userRecord.id)!;
    store.recordAudit(userRecord.id, 'login_succeeded', 'user', userRecord.id, 'success', 'password');
    res.json({
      token,
      expiresAtUtc,
      user: publicUser,
      stats: store.getArchiveStats(userRecord.id),
    });
  });

  app.post('/api/auth/logout', requireAuth, (req: AuthedRequest, res) => {
    if (req.sessionId && req.user) {
      store.revokeSession(req.sessionId);
      store.recordAudit(req.user.id, 'logout', 'session', req.sessionId, 'success');
    }
    res.json({ ok: true });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
    const user = req.user!;
    res.json({
      user,
      stats: store.getArchiveStats(user.id),
      serverTimeUtc: new Date().toISOString(),
    });
  });

  // Profile & account lifecycle
  app.patch('/api/profile', requireAuth, (req: AuthedRequest, res) => {
    const user = req.user!;
    const body = req.body ?? {};

    if (body.timezone !== undefined && body.timezone !== 'Asia/Kolkata' && body.timezone !== 'UTC') {
      res.status(400).json({ error: 'INVALID_TIMEZONE', message: 'Unsupported timezone.' });
      return;
    }

    const updated = store.updateProfile(user.id, {
      name: body.name,
      timezone: body.timezone,
      language: body.language,
      theme: body.theme,
      notifyEmailReminders: body.notifyEmailReminders,
      notifyCapsuleUnlock: body.notifyCapsuleUnlock,
      autoAnniversaryReminders: body.autoAnniversaryReminders,
    });

    if (!updated) {
      res.status(404).json({ error: 'NOT_FOUND', message: 'Account not found.' });
      return;
    }
    res.json({ user: updated });
  });

  app.get('/api/account/export', requireAuth, (req: AuthedRequest, res) => {
    const user = req.user!;
    const archive = store.exportOwnerArchive(user.id);
    if (!archive) {
      res.status(404).json({ error: 'NOT_FOUND', message: 'Account not found.' });
      return;
    }
    res.setHeader('Content-Disposition', `attachment; filename="lifevault-archive-${user.id}.json"`);
    res.json(archive);
  });

  app.delete('/api/account', requireAuth, (req: AuthedRequest, res) => {
    const user = req.user!;
    const { confirm } = req.body ?? {};
    if (confirm !== true) {
      res.status(400).json({ error: 'CONFIRMATION_REQUIRED', message: 'Explicit confirmation is required.' });
      return;
    }
    store.deleteAccount(user.id);
    res.json({ ok: true });
  });

  // Memories CRUD
  app.get('/api/memories', requireAuth, (req: AuthedRequest, res) => {
    const user = req.user!;
    const category = typeof req.query.category === 'string' ? req.query.category : undefined;
    const year = typeof req.query.year === 'string' ? req.query.year : undefined;
    const q = typeof req.query.q === 'string' ? req.query.q : undefined;

    if (category && category !== 'All' && !ALLOWED_CATEGORIES.includes(category as MemoryCategory)) {
      res.status(400).json({ error: 'INVALID_CATEGORY', message: 'Unsupported category filter.' });
      return;
    }

    const memories = store.listMemories(user.id, { category, year, q });
    res.json({ memories, stats: store.getArchiveStats(user.id) });
  });

  app.get('/api/memories/:id', requireAuth, (req: AuthedRequest, res) => {
    const user = req.user!;
    const memory = store.getMemory(user.id, req.params.id);
    if (!memory) {
      res.status(404).json({ error: 'NOT_FOUND', message: 'Memory not found.' });
      return;
    }
    res.json({ memory });
  });

  app.post('/api/memories', requireAuth, (req: AuthedRequest, res) => {
    const user = req.user!;
    const idempotencyKey = req.header('X-Idempotency-Key');
    if (idempotencyKey) {
      const existingId = store.findIdempotentResource(user.id, 'POST:/api/memories', idempotencyKey);
      if (existingId) {
        const existing = store.getMemory(user.id, existingId);
        if (existing) {
          res.status(200).json({ memory: existing, stats: store.getArchiveStats(user.id), deduplicated: true });
          return;
        }
      }
    }

    const { title, story, eventDate, location, category } = req.body ?? {};
    if (typeof title !== 'string' || title.trim().length === 0 || title.trim().length > 180) {
      res.status(400).json({ error: 'INVALID_TITLE', message: 'Memory title is required (up to 180 characters).' });
      return;
    }

    let parsedDate: string | null = null;
    if (eventDate !== null && eventDate !== undefined && eventDate !== '') {
      if (!isValidIsoDate(eventDate)) {
        res.status(400).json({ error: 'INVALID_DATE', message: 'Event date must be a valid YYYY-MM-DD date.' });
        return;
      }
      parsedDate = eventDate;
    }

    const cat: MemoryCategory =
      typeof category === 'string' && ALLOWED_CATEGORIES.includes(category as MemoryCategory)
        ? (category as MemoryCategory)
        : 'Milestones';

    const created = store.createMemory(user.id, {
      title,
      story: typeof story === 'string' ? story.slice(0, 10_000) : '',
      eventDate: parsedDate,
      location: typeof location === 'string' ? location.slice(0, 120) : '',
      category: cat,
    });

    if (idempotencyKey) {
      store.saveIdempotency(user.id, 'POST:/api/memories', idempotencyKey, created.id);
    }

    res.status(201).json({ memory: created, stats: store.getArchiveStats(user.id) });
  });

  app.put('/api/memories/:id', requireAuth, (req: AuthedRequest, res) => {
    const user = req.user!;
    const { title, story, eventDate, location, category, version } = req.body ?? {};

    if (typeof title !== 'string' || title.trim().length === 0 || title.trim().length > 180) {
      res.status(400).json({ error: 'INVALID_TITLE', message: 'Memory title is required (up to 180 characters).' });
      return;
    }

    let parsedDate: string | null = null;
    if (eventDate !== null && eventDate !== undefined && eventDate !== '') {
      if (!isValidIsoDate(eventDate)) {
        res.status(400).json({ error: 'INVALID_DATE', message: 'Event date must be a valid YYYY-MM-DD date.' });
        return;
      }
      parsedDate = eventDate;
    }

    const cat: MemoryCategory =
      typeof category === 'string' && ALLOWED_CATEGORIES.includes(category as MemoryCategory)
        ? (category as MemoryCategory)
        : 'Milestones';

    const result = store.updateMemory(user.id, req.params.id, {
      title,
      story: typeof story === 'string' ? story.slice(0, 10_000) : '',
      eventDate: parsedDate,
      location: typeof location === 'string' ? location.slice(0, 120) : '',
      category: cat,
      expectedVersion: typeof version === 'number' ? version : undefined,
    });

    if (result.status === 'not_found') {
      res.status(404).json({ error: 'NOT_FOUND', message: 'Memory not found.' });
      return;
    }
    if (result.status === 'conflict') {
      res.status(409).json({
        error: 'VERSION_CONFLICT',
        message: 'This memory was updated elsewhere. Refresh to see the latest version.',
        current: result.current,
      });
      return;
    }

    res.json({ memory: result.memory, stats: store.getArchiveStats(user.id) });
  });

  app.delete('/api/memories/:id', requireAuth, (req: AuthedRequest, res) => {
    const user = req.user!;
    store.deleteMemory(user.id, req.params.id);
    // Idempotent delete
    res.json({ ok: true, stats: store.getArchiveStats(user.id) });
  });

  // Media upload, gallery, and signed owner-scoped delivery
  app.post('/api/media/upload', requireAuth, (req: AuthedRequest, res) => {
    upload.single('file')(req, res, (err) => {
      if (err) {
        if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
          res.status(400).json({ error: 'FILE_TOO_LARGE', message: 'Images must be 5 MB or smaller.' });
          return;
        }
        res.status(400).json({ error: 'UPLOAD_ERROR', message: 'Could not process the uploaded file.' });
        return;
      }

      const user = req.user!;
      const file = req.file;
      const parentType = req.body?.parentType === 'capsule' ? 'capsule' : 'memory';
      const parentId = typeof req.body?.parentId === 'string' ? req.body.parentId : '';
      const alt = typeof req.body?.alt === 'string' ? req.body.alt.slice(0, 200) : 'Attached memory photograph';

      if (!file) {
        res.status(400).json({ error: 'MISSING_FILE', message: 'Please select an image file to upload.' });
        return;
      }

      const ext = ALLOWED_IMAGE_MIMES[file.mimetype];
      if (!ext || !hasValidImageSignature(file.buffer, file.mimetype)) {
        res.status(400).json({
          error: 'UNSUPPORTED_TYPE',
          message: 'Only valid JPEG, PNG, or WebP images up to 5 MB are supported.',
        });
        return;
      }

      // Verify ownership of parent record
      if (parentType === 'memory') {
        if (!store.getMemory(user.id, parentId)) {
          res.status(404).json({ error: 'PARENT_NOT_FOUND', message: 'Parent memory not found.' });
          return;
        }
      } else {
        if (!store.getCapsuleSummary(user.id, parentId)) {
          res.status(404).json({ error: 'PARENT_NOT_FOUND', message: 'Parent capsule not found.' });
          return;
        }
      }

      const ownerDir = path.resolve(UPLOADS_DIR, user.id);
      fs.mkdirSync(ownerDir, { recursive: true });
      const fileName = `${crypto.randomUUID()}.${ext}`;
      const targetPath = path.resolve(ownerDir, fileName);

      if (!targetPath.startsWith(ownerDir + path.sep)) {
        res.status(400).json({ error: 'INVALID_PATH', message: 'Invalid storage path.' });
        return;
      }

      fs.writeFileSync(targetPath, file.buffer);
      const asset = store.addLocalMedia(user.id, parentType, parentId, fileName, alt, file.mimetype, file.size);
      store.recordAudit(user.id, 'media_uploaded', parentType, parentId, 'success');

      res.status(201).json({ media: asset, stats: store.getArchiveStats(user.id) });
    });
  });

  app.delete('/api/media/:id', requireAuth, (req: AuthedRequest, res) => {
    const user = req.user!;
    const deleted = store.deleteMediaAsset(user.id, req.params.id);
    if (!deleted) {
      res.status(404).json({ error: 'NOT_FOUND', message: 'Media item not found.' });
      return;
    }
    res.json({ ok: true, stats: store.getArchiveStats(user.id) });
  });

  app.get('/api/gallery', requireAuth, (req: AuthedRequest, res) => {
    const user = req.user!;
    const q = typeof req.query.q === 'string' ? req.query.q : undefined;
    const items = store.listGallery(user.id, q);
    res.json({ items, stats: store.getArchiveStats(user.id) });
  });

  app.get('/api/media/:id', (req: AuthedRequest, res) => {
    const mediaId = req.params.id;
    let ownerId: string | null = null;

    const uid = typeof req.query.uid === 'string' ? req.query.uid : '';
    const exp = typeof req.query.exp === 'string' ? req.query.exp : '';
    const sig = typeof req.query.sig === 'string' ? req.query.sig : '';

    if (uid && exp && sig && verifyMediaSignature(mediaId, uid, exp, sig)) {
      ownerId = uid;
    } else {
      const token = extractBearerToken(req);
      if (token) {
        const user = store.validateSession(token);
        if (user) ownerId = user.id;
      }
    }

    if (!ownerId) {
      res.status(403).json({ error: 'FORBIDDEN', message: 'Access denied or expired media link.' });
      return;
    }

    const check = store.getMediaForDelivery(mediaId, ownerId);
    if (!check.allowed) {
      if (check.reason === 'CAPSULE_LOCKED') {
        res.status(403).json({ error: 'CAPSULE_LOCKED', message: 'Capsule media is sealed until unlock instant.' });
        return;
      }
      res.status(404).json({ error: 'NOT_FOUND', message: 'Media not found.' });
      return;
    }

    const { record } = check;
    if (record.kind === 'external' && record.externalUrl) {
      res.redirect(record.externalUrl);
      return;
    }

    if (!record.fileName) {
      res.status(404).json({ error: 'NOT_FOUND', message: 'Media file missing.' });
      return;
    }

    const ownerDir = path.resolve(UPLOADS_DIR, ownerId);
    const resolved = path.resolve(ownerDir, record.fileName);
    if (!resolved.startsWith(ownerDir + path.sep) || !fs.existsSync(resolved)) {
      res.status(404).json({ error: 'NOT_FOUND', message: 'Media file missing.' });
      return;
    }

    res.setHeader('Content-Type', record.mimeType);
    res.setHeader('Cache-Control', 'private, max-age=300');
    res.sendFile(resolved);
  });

  // Time Capsules (server-authoritative UTC gate!)
  app.get('/api/capsules', requireAuth, (req: AuthedRequest, res) => {
    const user = req.user!;
    const capsules = store.listCapsules(user.id);
    res.json({ capsules, serverTimeUtc: new Date().toISOString() });
  });

  app.get('/api/capsules/:id', requireAuth, (req: AuthedRequest, res) => {
    const user = req.user!;
    const result = store.openCapsule(user.id, req.params.id);
    if (result.status === 'not_found') {
      res.status(404).json({ error: 'NOT_FOUND', message: 'Time Capsule not found.' });
      return;
    }
    if (result.status === 'locked') {
      res.status(403).json({
        error: 'CAPSULE_LOCKED',
        unlockAtUtc: result.unlockAtUtc,
        serverTimeUtc: new Date().toISOString(),
        message: 'This Time Capsule is locked until its scheduled server UTC unlock instant.',
      });
      return;
    }
    res.json({ capsule: result.capsule, serverTimeUtc: new Date().toISOString() });
  });

  app.post('/api/capsules', requireAuth, (req: AuthedRequest, res) => {
    const user = req.user!;
    const idempotencyKey = req.header('X-Idempotency-Key');
    if (idempotencyKey) {
      const existingId = store.findIdempotentResource(user.id, 'POST:/api/capsules', idempotencyKey);
      if (existingId) {
        const existing = store.getCapsuleSummary(user.id, existingId);
        if (existing) {
          res.status(200).json({ capsule: existing, deduplicated: true });
          return;
        }
      }
    }

    const { title, letter, unlockDate, unlockTime, timezone } = req.body ?? {};
    if (typeof title !== 'string' || title.trim().length === 0 || title.trim().length > 160) {
      res.status(400).json({ error: 'INVALID_TITLE', message: 'Capsule title is required.' });
      return;
    }
    if (typeof letter !== 'string' || letter.trim().length === 0 || letter.trim().length > 20_000) {
      res.status(400).json({ error: 'INVALID_LETTER', message: 'Future-self letter cannot be empty.' });
      return;
    }
    if (!isValidIsoDate(unlockDate)) {
      res.status(400).json({ error: 'INVALID_DATE', message: 'Please choose a valid unlock date.' });
      return;
    }

    const timeVal = unlockTime === undefined || unlockTime === '' ? '09:00' : unlockTime;
    if (!isValidTimeHHMM(timeVal)) {
      res.status(400).json({ error: 'INVALID_TIME', message: 'Please choose a valid unlock time (HH:MM).' });
      return;
    }

    const tz: CapsuleTimezone = timezone === 'UTC' ? 'UTC' : 'IST';
    const unlockAtUtc = localDateTimeToUtcIso(unlockDate, timeVal, tz);

    if (Date.parse(unlockAtUtc) <= Date.now()) {
      res.status(400).json({
        error: 'UNLOCK_MUST_BE_FUTURE',
        message: 'Unlock date and time must be strictly in the future.',
      });
      return;
    }

    const capsule = store.createCapsule(user.id, {
      title,
      letter,
      unlockAtUtc,
      timezone: tz,
    });

    if (idempotencyKey) {
      store.saveIdempotency(user.id, 'POST:/api/capsules', idempotencyKey, capsule.id);
    }

    res.status(201).json({ capsule, stats: store.getArchiveStats(user.id) });
  });

  app.delete('/api/capsules/:id', requireAuth, (req: AuthedRequest, res) => {
    const user = req.user!;
    store.deleteCapsule(user.id, req.params.id);
    res.json({ ok: true, stats: store.getArchiveStats(user.id) });
  });

  // Reminders
  app.get('/api/reminders', requireAuth, (req: AuthedRequest, res) => {
    const user = req.user!;
    const reminders = store.listReminders(user.id);
    res.json({ reminders });
  });

  app.post('/api/reminders', requireAuth, (req: AuthedRequest, res) => {
    const user = req.user!;
    const idempotencyKey = req.header('X-Idempotency-Key');
    if (idempotencyKey) {
      const existingId = store.findIdempotentResource(user.id, 'POST:/api/reminders', idempotencyKey);
      if (existingId) {
        const list = store.listReminders(user.id);
        const existing = list.find((r) => r.id === existingId);
        if (existing) {
          res.status(200).json({ reminder: existing, deduplicated: true });
          return;
        }
      }
    }

    const { title, date, time, timezone, channel, linkedMemoryId, isAnniversary } = req.body ?? {};
    if (typeof title !== 'string' || title.trim().length === 0 || title.trim().length > 160) {
      res.status(400).json({ error: 'INVALID_TITLE', message: 'Reminder title is required.' });
      return;
    }
    if (!isValidIsoDate(date)) {
      res.status(400).json({ error: 'INVALID_DATE', message: 'Please choose a valid reminder date.' });
      return;
    }

    const timeVal = isValidTimeHHMM(time) ? time : '09:00';
    const tz: CapsuleTimezone = timezone === 'UTC' ? 'UTC' : 'IST';
    const ch: ReminderChannel =
      typeof channel === 'string' && ALLOWED_CHANNELS.includes(channel as ReminderChannel)
        ? (channel as ReminderChannel)
        : 'Email & in-app notification';

    let verifiedMemoryId: string | undefined;
    if (typeof linkedMemoryId === 'string' && linkedMemoryId) {
      const owned = store.getMemory(user.id, linkedMemoryId);
      if (owned) verifiedMemoryId = owned.id;
    }

    const reminder = store.createReminder(user.id, {
      title,
      date,
      time: timeVal,
      timezone: tz,
      channel: ch,
      linkedMemoryId: verifiedMemoryId,
      isAnniversary: Boolean(isAnniversary),
    });

    if (idempotencyKey) {
      store.saveIdempotency(user.id, 'POST:/api/reminders', idempotencyKey, reminder.id);
    }

    res.status(201).json({ reminder, stats: store.getArchiveStats(user.id) });
  });

  app.delete('/api/reminders/:id', requireAuth, (req: AuthedRequest, res) => {
    const user = req.user!;
    store.dismissReminder(user.id, req.params.id);
    res.json({ ok: true, stats: store.getArchiveStats(user.id) });
  });

  // Fallback 404 for unknown API routes
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'NOT_FOUND', message: 'API route not found.' });
  });

  // Vite middleware in dev or static dist in production
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  // Ensure DATA_DIR exists for safe persistence
  fs.mkdirSync(DATA_DIR, { recursive: true });

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`LifeVault server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start LifeVault server:', err);
  process.exit(1);
});

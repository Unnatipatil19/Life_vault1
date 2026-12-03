import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type {
  CapsuleSummary,
  CapsuleTimezone,
  GalleryItem,
  MediaAsset,
  Memory,
  MemoryCategory,
  Reminder,
  ReminderChannel,
  TimezoneOption,
  UnlockedCapsuleDetail,
  UserProfile,
} from '../src/types.ts';

export interface UserRecord extends UserProfile {
  passwordHash: string;
  passwordSalt: string;
}

export interface MediaRecord {
  id: string;
  ownerId: string;
  parentType: 'memory' | 'capsule';
  parentId: string;
  kind: 'external' | 'local';
  externalUrl?: string;
  fileName?: string;
  alt: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
}

export interface MemoryRecord {
  id: string;
  ownerId: string;
  title: string;
  story: string;
  eventDate: string | null;
  location: string;
  category: MemoryCategory;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface CapsuleRecord {
  id: string;
  ownerId: string;
  title: string;
  letter: string;
  sealedAtUtc: string;
  unlockAtUtc: string;
  timezone: CapsuleTimezone;
  createdAt: string;
}

export interface ReminderRecord {
  id: string;
  ownerId: string;
  title: string;
  date: string;
  time: string;
  timezone: CapsuleTimezone;
  channel: ReminderChannel;
  linkedMemoryId?: string;
  isAnniversary?: boolean;
  status: 'active' | 'due' | 'dismissed';
  createdAt: string;
}

export interface SessionRecord {
  id: string;
  userId: string;
  expiresAtUtc: string;
  createdAt: string;
}

export interface IdempotencyRecord {
  key: string;
  userId: string;
  endpoint: string;
  resourceId: string;
  createdAt: string;
}

export interface AuditEventRecord {
  id: string;
  actorId: string;
  action: string;
  targetType: string;
  targetId: string;
  outcome: 'success' | 'denied' | 'error';
  detail?: string;
  timestampUtc: string;
}

interface DatabaseSchema {
  users: UserRecord[];
  memories: MemoryRecord[];
  media: MediaRecord[];
  capsules: CapsuleRecord[];
  reminders: ReminderRecord[];
  sessions: SessionRecord[];
  idempotency: IdempotencyRecord[];
  auditEvents: AuditEventRecord[];
}

export const DATA_DIR = path.resolve(process.cwd(), 'data');
export const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');
const DB_FILE = path.resolve(DATA_DIR, 'lifevault-db.json');

const SESSION_SIGNING_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
    ? process.env.SESSION_SECRET
    : crypto.randomBytes(32).toString('hex');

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

export const DEMO_USER_EMAIL = 'rohan.sharma@lifevault.in';

const STITCH_IMAGES = {
  avatar:
    'https://lh3.googleusercontent.com/aida/ALJJyrA-j9o3SGpZBBKzdxWS_fx27eL1tqts915U3Fu4AyALvpVgr7dE_3-x4yxckevUjl3yDjVPP_x5PPePH4I5sy70yh8McEldOjN0s67j43w8QzxnEpBvoDrjZPxsLNyi2O7i-bJVFbpsW0tAyCLa1h3BBFVJL4eVfW9qsW6nTLun58KXFrXnvLd-b-epHePcr-OHotjqk2ZHd1E1UKwz7j4Rp5gVpdoNF29n4xsHDgmgqDvl0h4',
  keys:
    'https://lh3.googleusercontent.com/aida/ALJJyrBMGZTqNJ8tw0o5jX6wiQmfA0XQg5hZ93gy4ikvJgF2pdJnxs_IQmVLuFglkByaD7VVcUXeTVntzEB7otIPulXGv7kro5KGi5Vzqgec26E2VNu0R796KN_y0QyAtR42csJdbHC2F9vKNrjmawifgjEvsWd0QKlECvD2aEc9vxjIfnDCMqo5T_JOdLh-aYj3qLT2CLnZVxx_-Ljx9gh92qjWSmKrKCJm28ZWl8BFmIcvx0xts8C6CBbVvV5HoTie',
  mysuru:
    'https://lh3.googleusercontent.com/aida/ALJJyrDyMB_L-tM3m3h-XoS61-pdTevWvO5dBIcRC4H_yR0W8B1_gdKmr4HFx9G6DVR6YApxOqYdr1PAqTElVTEhGhJPemz9Zf_B-Ttg8DwYkYK96pjY6WZ2ykKhITPOUTo0t9PUtjz9tlvJbnO8KfYLqQnN3bfAhYxxQ6uT3wixfgcS5cQfer29glU82dENZXvcuvgWNIG_dBUTPpZVaH25BkPqgS1TwGIqva_tgTQVo8tLxDjOmh3XhvszP7g-cROZ',
  rajmachi:
    'https://lh3.googleusercontent.com/aida/ALJJyrDZ0yNjUMJgm3NV7CzEq7d0FMrBEj6rDKXK4OJcRQnQEGie4C76MAmOHqEYH8Tm7Kz8YvbgAr4hvzOYElJmusR6gbDny28LmEbo3DBDyt7eb1ZJuDKx27bvGLKxkiVhdAuMFqQIuFeqZ_PoaDZ1fI_JQ5dYvCxmqzfG3lf8W4Wb7rKNrykC6edpGl9P9Dx-V3e3AAo8lgNAIgDDVCyqahqak31J9gktU0rJa6QL-PMUdK9s8A6JF0zySBAPG_8d',
  cubbon:
    'https://lh3.googleusercontent.com/aida/ALJJyrBQS95gPHxvtWwuV-1XQnaK_jqvZAjVAoPZHQgZecBhY21fIsUg238fSXW2TVywLloxZFjog0EGhXdqK4GrPy05rEnM6CMoAbPWM1AeyKhT7vkUf0RYdTqjWp8fOu3v9ufmeX00zbY7ohuZirVYCD0v2E_YHg0ZTMASOtr_AJvsQ0idI5UR2TGs8A_qTynN3FBSgxujhD1roA6B20gNIiPXVIeSP_wBtHLleysCzP7uTbokpqkVadQmVn1UaA',
};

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

export function signSessionToken(sessionId: string, userId: string): string {
  const payload = `${sessionId}.${userId}`;
  const sig = crypto.createHmac('sha256', SESSION_SIGNING_SECRET).update(payload).digest('hex');
  return `${payload}.${sig}`;
}

export function verifySessionToken(token: string): { sessionId: string; userId: string } | null {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [sessionId, userId, sig] = parts;
  if (!sessionId || !userId || !sig) return null;
  const expected = crypto
    .createHmac('sha256', SESSION_SIGNING_SECRET)
    .update(`${sessionId}.${userId}`)
    .digest('hex');
  const a = Buffer.from(sig, 'hex');
  const b = Buffer.from(expected, 'hex');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  return { sessionId, userId };
}

export function signMediaAccess(mediaId: string, ownerId: string, ttlMs = 15 * 60 * 1000): string {
  const exp = Date.now() + ttlMs;
  const data = `${mediaId}.${ownerId}.${exp}`;
  const sig = crypto.createHmac('sha256', SESSION_SIGNING_SECRET).update(data).digest('hex');
  return `/api/media/${encodeURIComponent(mediaId)}?uid=${encodeURIComponent(ownerId)}&exp=${exp}&sig=${sig}`;
}

export function verifyMediaSignature(mediaId: string, uid: string, expStr: string, sig: string): boolean {
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || Date.now() > exp) return false;
  const expected = crypto
    .createHmac('sha256', SESSION_SIGNING_SECRET)
    .update(`${mediaId}.${uid}.${exp}`)
    .digest('hex');
  const a = Buffer.from(sig, 'hex');
  const b = Buffer.from(expected, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function buildSeedData(): DatabaseSchema {
  const demoUserId = 'usr_rohan_sharma';
  const { hash, salt } = hashPassword('lifevault-demo-2026');

  const users: UserRecord[] = [
    {
      id: demoUserId,
      name: 'Rohan Sharma',
      email: DEMO_USER_EMAIL,
      avatarUrl: STITCH_IMAGES.avatar,
      timezone: 'Asia/Kolkata',
      language: 'en-IN',
      theme: 'light',
      notifyEmailReminders: true,
      notifyCapsuleUnlock: true,
      autoAnniversaryReminders: true,
      createdAt: '2025-01-10T06:00:00.000Z',
      passwordHash: hash,
      passwordSalt: salt,
    },
  ];

  const memories: MemoryRecord[] = [
    {
      id: 'mem_indiranagar_keys',
      ownerId: demoUserId,
      title: 'Keys to our Indiranagar apartment',
      story:
        'Unpacked the bookshelves before assembling the bed. Brewed the first pot of filter coffee while the morning sun hit the teak dining table.\n\nEverything was still in cardboard boxes, but having our own quiet corner of Indiranagar felt worth marking down immediately.',
      eventDate: '2026-11-02',
      location: 'Indiranagar, Bengaluru',
      category: 'Milestones',
      version: 1,
      createdAt: '2026-11-02T05:30:00.000Z',
      updatedAt: '2026-11-02T05:30:00.000Z',
    },
    {
      id: 'mem_amma_birthday',
      ownerId: demoUserId,
      title: "Amma's 60th birthday dinner",
      story:
        'Three generations around the courtyard table. Dad played old Kishore Kumar records after dessert while everyone shared stories from the 1990s.',
      eventDate: '2026-10-19',
      location: 'Mysuru',
      category: 'Family',
      version: 1,
      createdAt: '2026-10-19T16:15:00.000Z',
      updatedAt: '2026-10-19T16:15:00.000Z',
    },
    {
      id: 'mem_rajmachi_trek',
      ownerId: demoUserId,
      title: 'Monsoon trek to Rajmachi Fort',
      story:
        'Four hours through steady rain and valley mist. The clouds parted for ten minutes at the summit—long enough for hot chai and a quiet view.',
      eventDate: '2026-08-18',
      location: 'Rajmachi Fort, Lonavala',
      category: 'Travel',
      version: 1,
      createdAt: '2026-08-18T11:45:00.000Z',
      updatedAt: '2026-08-18T11:45:00.000Z',
    },
    {
      id: 'mem_cubbon_walk',
      ownerId: demoUserId,
      title: 'Morning walk before starting the new role',
      story:
        'Took an hour in Cubbon Park before logging in for day one. Wrote down three things I wanted to learn this year.',
      eventDate: '2026-03-14',
      location: 'Cubbon Park, Bengaluru',
      category: 'Career',
      version: 1,
      createdAt: '2026-03-14T02:30:00.000Z',
      updatedAt: '2026-03-14T02:30:00.000Z',
    },
    {
      id: 'mem_diwali_pune',
      ownerId: demoUserId,
      title: 'Diwali terrace lanterns in Pune',
      story:
        'Strung paper akash kandil lanterns across the old terrace railing before dusk. Neighbours brought up warm karanji and chakli.',
      eventDate: '2025-10-20',
      location: 'Kothrud, Pune',
      category: 'Family',
      version: 1,
      createdAt: '2025-10-20T14:20:00.000Z',
      updatedAt: '2025-10-20T14:20:00.000Z',
    },
    {
      id: 'mem_hampi_weekend',
      ownerId: demoUserId,
      title: 'First solo weekend in Hampi',
      story:
        'Rented a bicycle before sunrise and rode past the Tungabhadra boulders to Vittala Temple while the morning fog still clung to the banana plantations.',
      eventDate: '2025-02-09',
      location: 'Hampi, Karnataka',
      category: 'Travel',
      version: 1,
      createdAt: '2025-02-09T09:10:00.000Z',
      updatedAt: '2025-02-09T09:10:00.000Z',
    },
  ];

  const media: MediaRecord[] = [
    {
      id: 'med_keys',
      ownerId: demoUserId,
      parentType: 'memory',
      parentId: 'mem_indiranagar_keys',
      kind: 'external',
      externalUrl: STITCH_IMAGES.keys,
      alt: 'Brass house keys on a sunlit wooden dining table beside filter coffee and book boxes',
      mimeType: 'image/jpeg',
      sizeBytes: 245760,
      createdAt: '2026-11-02T05:30:00.000Z',
    },
    {
      id: 'med_mysuru',
      ownerId: demoUserId,
      parentType: 'memory',
      parentId: 'mem_amma_birthday',
      kind: 'external',
      externalUrl: STITCH_IMAGES.mysuru,
      alt: 'Indian family dinner table in a courtyard lit by warm string lights',
      mimeType: 'image/jpeg',
      sizeBytes: 312000,
      createdAt: '2026-10-19T16:15:00.000Z',
    },
    {
      id: 'med_rajmachi',
      ownerId: demoUserId,
      parentType: 'memory',
      parentId: 'mem_rajmachi_trek',
      kind: 'external',
      externalUrl: STITCH_IMAGES.rajmachi,
      alt: 'Lush green Sahyadri mountain hills in monsoon mist near Lonavala',
      mimeType: 'image/jpeg',
      sizeBytes: 288400,
      createdAt: '2026-08-18T11:45:00.000Z',
    },
    {
      id: 'med_cubbon',
      ownerId: demoUserId,
      parentType: 'memory',
      parentId: 'mem_cubbon_walk',
      kind: 'external',
      externalUrl: STITCH_IMAGES.cubbon,
      alt: 'Tree-lined walking path in Cubbon Park Bengaluru in golden morning sunlight',
      mimeType: 'image/jpeg',
      sizeBytes: 274100,
      createdAt: '2026-03-14T02:30:00.000Z',
    },
    {
      id: 'med_cap_blr_1',
      ownerId: demoUserId,
      parentType: 'capsule',
      parentId: 'cap_bengaluru_first_year',
      kind: 'external',
      externalUrl: STITCH_IMAGES.cubbon,
      alt: 'Early morning walk in Cubbon Park during the first month in Bengaluru',
      mimeType: 'image/jpeg',
      sizeBytes: 274100,
      createdAt: '2025-12-01T02:30:00.000Z',
    },
    {
      id: 'med_cap_blr_2',
      ownerId: demoUserId,
      parentType: 'capsule',
      parentId: 'cap_bengaluru_first_year',
      kind: 'external',
      externalUrl: STITCH_IMAGES.keys,
      alt: 'Morning filter coffee and keys on a sunlit table',
      mimeType: 'image/jpeg',
      sizeBytes: 245760,
      createdAt: '2025-12-01T02:30:00.000Z',
    },
  ];

  const capsules: CapsuleRecord[] = [
    {
      id: 'cap_bengaluru_first_year',
      ownerId: demoUserId,
      title: 'First year in Bengaluru',
      letter:
        'Dear future me — If you are reading this on December 1st, 2026, you made it through the first full year in a new city. I hope the morning walks around Cubbon Park stuck, and that you still call home every Sunday night.',
      sealedAtUtc: '2025-12-01T02:30:00.000Z',
      unlockAtUtc: '2026-12-01T02:30:00.000Z', // 08:00 IST on 01 Dec 2026
      timezone: 'IST',
      createdAt: '2025-12-01T02:30:00.000Z',
    },
    {
      id: 'cap_35_self',
      ownerId: demoUserId,
      title: 'Letter to my 35-year-old self',
      letter:
        'You set this aside in 2025 when everything felt fast. Take a breath, look back at how far you have walked, and ask whether you are still making time for quiet Sunday mornings with family.',
      sealedAtUtc: '2025-11-14T03:30:00.000Z',
      unlockAtUtc: '2028-11-14T03:30:00.000Z', // 09:00 IST on 14 Nov 2028
      timezone: 'IST',
      createdAt: '2025-11-14T03:30:00.000Z',
    },
  ];

  const reminders: ReminderRecord[] = [
    {
      id: 'rem_dad_retirement',
      ownerId: demoUserId,
      title: "Dad's retirement dinner",
      date: '2026-12-12',
      time: '09:00',
      timezone: 'IST',
      channel: 'Email & in-app notification',
      status: 'active',
      createdAt: '2026-11-20T09:00:00.000Z',
    },
    {
      id: 'rem_rajmachi_anniversary',
      ownerId: demoUserId,
      title: 'Rajmachi trek anniversary',
      date: '2027-08-18',
      time: '08:00',
      timezone: 'IST',
      channel: 'Email & in-app notification',
      linkedMemoryId: 'mem_rajmachi_trek',
      isAnniversary: true,
      status: 'active',
      createdAt: '2026-08-18T12:00:00.000Z',
    },
  ];

  return {
    users,
    memories,
    media,
    capsules,
    reminders,
    sessions: [],
    idempotency: [],
    auditEvents: [],
  };
}

class LifeVaultStore {
  private db: DatabaseSchema;

  constructor() {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });

    if (fs.existsSync(DB_FILE)) {
      try {
        const raw = fs.readFileSync(DB_FILE, 'utf-8');
        const parsed = JSON.parse(raw) as Partial<DatabaseSchema>;
        this.db = {
          users: parsed.users ?? [],
          memories: parsed.memories ?? [],
          media: parsed.media ?? [],
          capsules: parsed.capsules ?? [],
          reminders: parsed.reminders ?? [],
          sessions: parsed.sessions ?? [],
          idempotency: parsed.idempotency ?? [],
          auditEvents: parsed.auditEvents ?? [],
        };
      } catch {
        this.db = buildSeedData();
        this.persist();
      }
    } else {
      this.db = buildSeedData();
      this.persist();
    }
  }

  private persist(): void {
    const tmpFile = `${DB_FILE}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(this.db, null, 2), 'utf-8');
    fs.renameSync(tmpFile, DB_FILE);
  }

  private toPublicProfile(user: UserRecord): UserProfile {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      avatarUrl: user.avatarUrl,
      timezone: user.timezone,
      language: user.language,
      theme: user.theme,
      notifyEmailReminders: user.notifyEmailReminders,
      notifyCapsuleUnlock: user.notifyCapsuleUnlock,
      autoAnniversaryReminders: user.autoAnniversaryReminders,
      createdAt: user.createdAt,
    };
  }

  private toPublicMedia(record: MediaRecord): MediaAsset {
    const url =
      record.kind === 'external' && record.externalUrl
        ? record.externalUrl
        : signMediaAccess(record.id, record.ownerId);

    return {
      id: record.id,
      ownerId: record.ownerId,
      parentType: record.parentType,
      parentId: record.parentId,
      url,
      alt: record.alt,
      mimeType: record.mimeType,
      sizeBytes: record.sizeBytes,
      createdAt: record.createdAt,
    };
  }

  public recordAudit(
    actorId: string,
    action: string,
    targetType: string,
    targetId: string,
    outcome: 'success' | 'denied' | 'error',
    detail?: string,
  ): void {
    this.db.auditEvents.push({
      id: `aud_${crypto.randomUUID()}`,
      actorId,
      action,
      targetType,
      targetId,
      outcome,
      detail,
      timestampUtc: new Date().toISOString(),
    });
    if (this.db.auditEvents.length > 500) {
      this.db.auditEvents = this.db.auditEvents.slice(-500);
    }
    this.persist();
  }

  // Auth & Sessions
  public getDemoUser(): UserProfile | null {
    const user = this.db.users.find((u) => u.email === DEMO_USER_EMAIL);
    return user ? this.toPublicProfile(user) : null;
  }

  public findUserByEmail(email: string): UserRecord | undefined {
    const normalized = email.trim().toLowerCase();
    return this.db.users.find((u) => u.email.toLowerCase() === normalized);
  }

  public getUserById(userId: string): UserProfile | null {
    const user = this.db.users.find((u) => u.id === userId);
    return user ? this.toPublicProfile(user) : null;
  }

  public registerUser(name: string, email: string, password: string): UserProfile {
    const normalizedEmail = email.trim().toLowerCase();
    if (this.findUserByEmail(normalizedEmail)) {
      throw new Error('EMAIL_EXISTS');
    }
    const { hash, salt } = hashPassword(password);
    const user: UserRecord = {
      id: `usr_${crypto.randomUUID()}`,
      name: name.trim(),
      email: normalizedEmail,
      avatarUrl: '',
      timezone: 'Asia/Kolkata',
      language: 'en-IN',
      theme: 'light',
      notifyEmailReminders: true,
      notifyCapsuleUnlock: true,
      autoAnniversaryReminders: true,
      createdAt: new Date().toISOString(),
      passwordHash: hash,
      passwordSalt: salt,
    };
    this.db.users.push(user);
    this.recordAudit(user.id, 'account_created', 'user', user.id, 'success');
    return this.toPublicProfile(user);
  }

  public createSession(userId: string): { token: string; expiresAtUtc: string } {
    const sessionId = `ses_${crypto.randomUUID()}`;
    const expiresAtUtc = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
    this.db.sessions.push({
      id: sessionId,
      userId,
      expiresAtUtc,
      createdAt: new Date().toISOString(),
    });
    this.persist();
    return { token: signSessionToken(sessionId, userId), expiresAtUtc };
  }

  public validateSession(token: string): UserProfile | null {
    const verified = verifySessionToken(token);
    if (!verified) return null;
    const session = this.db.sessions.find(
      (s) => s.id === verified.sessionId && s.userId === verified.userId,
    );
    if (!session) return null;
    if (Date.now() > Date.parse(session.expiresAtUtc)) {
      this.revokeSession(verified.sessionId);
      return null;
    }
    return this.getUserById(session.userId);
  }

  public revokeSession(sessionId: string): void {
    this.db.sessions = this.db.sessions.filter((s) => s.id !== sessionId);
    this.persist();
  }

  public updateProfile(
    userId: string,
    patch: Partial<{
      name: string;
      timezone: TimezoneOption;
      language: 'en-IN' | 'en-US';
      theme: 'light' | 'dark';
      notifyEmailReminders: boolean;
      notifyCapsuleUnlock: boolean;
      autoAnniversaryReminders: boolean;
    }>,
  ): UserProfile | null {
    const user = this.db.users.find((u) => u.id === userId);
    if (!user) return null;
    if (typeof patch.name === 'string' && patch.name.trim()) user.name = patch.name.trim().slice(0, 80);
    if (patch.timezone === 'Asia/Kolkata' || patch.timezone === 'UTC') user.timezone = patch.timezone;
    if (patch.language === 'en-IN' || patch.language === 'en-US') user.language = patch.language;
    if (patch.theme === 'light' || patch.theme === 'dark') user.theme = patch.theme;
    if (typeof patch.notifyEmailReminders === 'boolean') user.notifyEmailReminders = patch.notifyEmailReminders;
    if (typeof patch.notifyCapsuleUnlock === 'boolean') user.notifyCapsuleUnlock = patch.notifyCapsuleUnlock;
    if (typeof patch.autoAnniversaryReminders === 'boolean')
      user.autoAnniversaryReminders = patch.autoAnniversaryReminders;

    this.recordAudit(userId, 'settings_updated', 'user', userId, 'success');
    return this.toPublicProfile(user);
  }

  // Idempotency helper
  public findIdempotentResource(userId: string, endpoint: string, key: string): string | null {
    const match = this.db.idempotency.find(
      (r) => r.userId === userId && r.endpoint === endpoint && r.key === key,
    );
    return match ? match.resourceId : null;
  }

  public saveIdempotency(userId: string, endpoint: string, key: string, resourceId: string): void {
    this.db.idempotency.push({
      key,
      userId,
      endpoint,
      resourceId,
      createdAt: new Date().toISOString(),
    });
    if (this.db.idempotency.length > 500) {
      this.db.idempotency = this.db.idempotency.slice(-500);
    }
    this.persist();
  }

  // Memories (owner-scoped)
  private attachMemoryMedia(memory: MemoryRecord): Memory {
    const media = this.db.media
      .filter((m) => m.ownerId === memory.ownerId && m.parentType === 'memory' && m.parentId === memory.id)
      .map((m) => this.toPublicMedia(m));
    return { ...memory, media };
  }

  public listMemories(ownerId: string, filters?: { category?: string; year?: string; q?: string }): Memory[] {
    let rows = this.db.memories.filter((m) => m.ownerId === ownerId);

    if (filters?.category && filters.category !== 'All') {
      rows = rows.filter((m) => m.category === filters.category);
    }

    if (filters?.year && filters.year !== 'all') {
      if (filters.year === 'undated') {
        rows = rows.filter((m) => !m.eventDate);
      } else {
        rows = rows.filter((m) => m.eventDate?.startsWith(`${filters.year}-`));
      }
    }

    if (filters?.q && filters.q.trim()) {
      const q = filters.q.trim().toLowerCase();
      rows = rows.filter(
        (m) =>
          m.title.toLowerCase().includes(q) ||
          m.story.toLowerCase().includes(q) ||
          m.location.toLowerCase().includes(q) ||
          m.category.toLowerCase().includes(q),
      );
    }

    // Chronological descending by eventDate, undated last, deterministic tie-breaker on createdAt then id
    rows.sort((a, b) => {
      if (a.eventDate && !b.eventDate) return -1;
      if (!a.eventDate && b.eventDate) return 1;
      if (a.eventDate && b.eventDate && a.eventDate !== b.eventDate) {
        return b.eventDate.localeCompare(a.eventDate);
      }
      if (a.createdAt !== b.createdAt) return b.createdAt.localeCompare(a.createdAt);
      return b.id.localeCompare(a.id);
    });

    return rows.map((m) => this.attachMemoryMedia(m));
  }

  public getMemory(ownerId: string, memoryId: string): Memory | null {
    const mem = this.db.memories.find((m) => m.id === memoryId && m.ownerId === ownerId);
    return mem ? this.attachMemoryMedia(mem) : null;
  }

  public createMemory(
    ownerId: string,
    input: {
      title: string;
      story: string;
      eventDate: string | null;
      location: string;
      category: MemoryCategory;
    },
  ): Memory {
    const now = new Date().toISOString();
    const record: MemoryRecord = {
      id: `mem_${crypto.randomUUID()}`,
      ownerId,
      title: input.title.trim(),
      story: input.story.trim(),
      eventDate: input.eventDate,
      location: input.location.trim(),
      category: input.category,
      version: 1,
      createdAt: now,
      updatedAt: now,
    };
    this.db.memories.push(record);
    this.recordAudit(ownerId, 'memory_created', 'memory', record.id, 'success');
    return this.attachMemoryMedia(record);
  }

  public updateMemory(
    ownerId: string,
    memoryId: string,
    input: {
      title: string;
      story: string;
      eventDate: string | null;
      location: string;
      category: MemoryCategory;
      expectedVersion?: number;
    },
  ): { status: 'ok'; memory: Memory } | { status: 'not_found' } | { status: 'conflict'; current: Memory } {
    const record = this.db.memories.find((m) => m.id === memoryId && m.ownerId === ownerId);
    if (!record) return { status: 'not_found' };

    if (typeof input.expectedVersion === 'number' && input.expectedVersion !== record.version) {
      return { status: 'conflict', current: this.attachMemoryMedia(record) };
    }

    record.title = input.title.trim();
    record.story = input.story.trim();
    record.eventDate = input.eventDate;
    record.location = input.location.trim();
    record.category = input.category;
    record.version += 1;
    record.updatedAt = new Date().toISOString();

    this.recordAudit(ownerId, 'memory_updated', 'memory', record.id, 'success');
    return { status: 'ok', memory: this.attachMemoryMedia(record) };
  }

  public deleteMemory(ownerId: string, memoryId: string): boolean {
    const existing = this.db.memories.find((m) => m.id === memoryId && m.ownerId === ownerId);
    if (!existing) return false;

    this.db.memories = this.db.memories.filter((m) => !(m.id === memoryId && m.ownerId === ownerId));
    const attached = this.db.media.filter(
      (m) => m.ownerId === ownerId && m.parentType === 'memory' && m.parentId === memoryId,
    );
    for (const item of attached) {
      this.removeLocalMediaFile(ownerId, item);
    }
    this.db.media = this.db.media.filter(
      (m) => !(m.ownerId === ownerId && m.parentType === 'memory' && m.parentId === memoryId),
    );
    this.recordAudit(ownerId, 'memory_deleted', 'memory', memoryId, 'success');
    return true;
  }

  // Media (owner-scoped + signed access)
  public addLocalMedia(
    ownerId: string,
    parentType: 'memory' | 'capsule',
    parentId: string,
    fileName: string,
    alt: string,
    mimeType: string,
    sizeBytes: number,
  ): MediaAsset {
    const record: MediaRecord = {
      id: `med_${crypto.randomUUID()}`,
      ownerId,
      parentType,
      parentId,
      kind: 'local',
      fileName,
      alt: alt || 'Attached memory photograph',
      mimeType,
      sizeBytes,
      createdAt: new Date().toISOString(),
    };
    this.db.media.push(record);
    this.persist();
    return this.toPublicMedia(record);
  }

  public deleteMediaAsset(ownerId: string, mediaId: string): boolean {
    const item = this.db.media.find((m) => m.id === mediaId && m.ownerId === ownerId);
    if (!item) return false;
    this.removeLocalMediaFile(ownerId, item);
    this.db.media = this.db.media.filter((m) => !(m.id === mediaId && m.ownerId === ownerId));
    this.persist();
    return true;
  }

  private removeLocalMediaFile(ownerId: string, item: MediaRecord): void {
    if (item.kind !== 'local' || !item.fileName) return;
    const ownerDir = path.resolve(UPLOADS_DIR, ownerId);
    const resolved = path.resolve(ownerDir, item.fileName);
    if (resolved.startsWith(ownerDir + path.sep) && fs.existsSync(resolved)) {
      try {
        fs.unlinkSync(resolved);
      } catch {
        // Ignore missing file on disk
      }
    }
  }

  public getMediaForDelivery(
    mediaId: string,
    ownerId: string,
  ): { allowed: true; record: MediaRecord } | { allowed: false; reason: 'NOT_FOUND' | 'CAPSULE_LOCKED' } {
    const record = this.db.media.find((m) => m.id === mediaId && m.ownerId === ownerId);
    if (!record) return { allowed: false, reason: 'NOT_FOUND' };

    if (record.parentType === 'capsule') {
      const cap = this.db.capsules.find((c) => c.id === record.parentId && c.ownerId === ownerId);
      if (!cap) return { allowed: false, reason: 'NOT_FOUND' };
      if (Date.now() < Date.parse(cap.unlockAtUtc)) {
        this.recordAudit(ownerId, 'capsule_media_denied', 'capsule', cap.id, 'denied');
        return { allowed: false, reason: 'CAPSULE_LOCKED' };
      }
    }

    return { allowed: true, record };
  }

  public listGallery(ownerId: string, q?: string): GalleryItem[] {
    const memoriesById = new Map(
      this.db.memories.filter((m) => m.ownerId === ownerId).map((m) => [m.id, m]),
    );
    let items: GalleryItem[] = [];

    for (const m of this.db.media) {
      if (m.ownerId !== ownerId || m.parentType !== 'memory') continue;
      const parent = memoriesById.get(m.parentId);
      if (!parent) continue;
      items.push({
        mediaId: m.id,
        url: this.toPublicMedia(m).url,
        alt: m.alt,
        mimeType: m.mimeType,
        createdAt: m.createdAt,
        memoryId: parent.id,
        memoryTitle: parent.title,
        memoryEventDate: parent.eventDate,
        memoryCategory: parent.category,
        memoryLocation: parent.location,
      });
    }

    if (q && q.trim()) {
      const query = q.trim().toLowerCase();
      items = items.filter(
        (i) =>
          i.memoryTitle.toLowerCase().includes(query) ||
          i.memoryCategory.toLowerCase().includes(query) ||
          i.memoryLocation.toLowerCase().includes(query) ||
          i.alt.toLowerCase().includes(query),
      );
    }

    items.sort((a, b) => {
      const da = a.memoryEventDate ?? '';
      const db = b.memoryEventDate ?? '';
      if (da !== db) return db.localeCompare(da);
      return b.createdAt.localeCompare(a.createdAt);
    });

    return items;
  }

  // Time Capsules (server-time authoritative lock!)
  private toCapsuleSummary(cap: CapsuleRecord): CapsuleSummary {
    const now = Date.now();
    const unlockMs = Date.parse(cap.unlockAtUtc);
    const unlocked = now >= unlockMs;
    const msLeft = Math.max(0, unlockMs - now);
    const daysRemaining = unlocked ? 0 : Math.ceil(msLeft / (1000 * 60 * 60 * 24));
    const attachmentCount = this.db.media.filter(
      (m) => m.ownerId === cap.ownerId && m.parentType === 'capsule' && m.parentId === cap.id,
    ).length;

    return {
      id: cap.id,
      ownerId: cap.ownerId,
      title: cap.title,
      sealedAtUtc: cap.sealedAtUtc,
      unlockAtUtc: cap.unlockAtUtc,
      timezone: cap.timezone,
      status: unlocked ? 'unlocked' : 'locked',
      attachmentCount,
      daysRemaining,
      isReadyToOpen: unlocked,
    };
  }

  public listCapsules(ownerId: string): CapsuleSummary[] {
    return this.db.capsules
      .filter((c) => c.ownerId === ownerId)
      .sort((a, b) => Date.parse(a.unlockAtUtc) - Date.parse(b.unlockAtUtc))
      .map((c) => this.toCapsuleSummary(c));
  }

  public getCapsuleSummary(ownerId: string, capsuleId: string): CapsuleSummary | null {
    const cap = this.db.capsules.find((c) => c.id === capsuleId && c.ownerId === ownerId);
    return cap ? this.toCapsuleSummary(cap) : null;
  }

  public openCapsule(
    ownerId: string,
    capsuleId: string,
  ):
    | { status: 'ok'; capsule: UnlockedCapsuleDetail }
    | { status: 'locked'; unlockAtUtc: string }
    | { status: 'not_found' } {
    const cap = this.db.capsules.find((c) => c.id === capsuleId && c.ownerId === ownerId);
    if (!cap) return { status: 'not_found' };

    if (Date.now() < Date.parse(cap.unlockAtUtc)) {
      this.recordAudit(ownerId, 'capsule_unlock_denied', 'capsule', cap.id, 'denied', 'Before UTC unlock instant');
      return { status: 'locked', unlockAtUtc: cap.unlockAtUtc };
    }

    const media = this.db.media
      .filter((m) => m.ownerId === ownerId && m.parentType === 'capsule' && m.parentId === cap.id)
      .map((m) => this.toPublicMedia(m));

    this.recordAudit(ownerId, 'capsule_unlocked_viewed', 'capsule', cap.id, 'success');
    return {
      status: 'ok',
      capsule: {
        ...this.toCapsuleSummary(cap),
        letter: cap.letter,
        media,
      },
    };
  }

  public createCapsule(
    ownerId: string,
    input: { title: string; letter: string; unlockAtUtc: string; timezone: CapsuleTimezone },
  ): CapsuleSummary {
    const nowIso = new Date().toISOString();
    const record: CapsuleRecord = {
      id: `cap_${crypto.randomUUID()}`,
      ownerId,
      title: input.title.trim(),
      letter: input.letter.trim(),
      sealedAtUtc: nowIso,
      unlockAtUtc: input.unlockAtUtc,
      timezone: input.timezone,
      createdAt: nowIso,
    };
    this.db.capsules.push(record);
    this.recordAudit(ownerId, 'capsule_created', 'capsule', record.id, 'success');
    return this.toCapsuleSummary(record);
  }

  public deleteCapsule(ownerId: string, capsuleId: string): boolean {
    const cap = this.db.capsules.find((c) => c.id === capsuleId && c.ownerId === ownerId);
    if (!cap) return false;
    this.db.capsules = this.db.capsules.filter((c) => !(c.id === capsuleId && c.ownerId === ownerId));
    const attached = this.db.media.filter(
      (m) => m.ownerId === ownerId && m.parentType === 'capsule' && m.parentId === capsuleId,
    );
    for (const item of attached) {
      this.removeLocalMediaFile(ownerId, item);
    }
    this.db.media = this.db.media.filter(
      (m) => !(m.ownerId === ownerId && m.parentType === 'capsule' && m.parentId === capsuleId),
    );
    this.recordAudit(ownerId, 'capsule_deleted', 'capsule', capsuleId, 'success');
    return true;
  }

  // Reminders
  public listReminders(ownerId: string): Reminder[] {
    const memoriesById = new Map(
      this.db.memories.filter((m) => m.ownerId === ownerId).map((m) => [m.id, m.title]),
    );
    return this.db.reminders
      .filter((r) => r.ownerId === ownerId && r.status !== 'dismissed')
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((r) => ({
        ...r,
        linkedMemoryTitle: r.linkedMemoryId ? memoriesById.get(r.linkedMemoryId) : undefined,
      }));
  }

  public createReminder(
    ownerId: string,
    input: {
      title: string;
      date: string;
      time: string;
      timezone: CapsuleTimezone;
      channel: ReminderChannel;
      linkedMemoryId?: string;
      isAnniversary?: boolean;
    },
  ): Reminder {
    const record: ReminderRecord = {
      id: `rem_${crypto.randomUUID()}`,
      ownerId,
      title: input.title.trim(),
      date: input.date,
      time: input.time,
      timezone: input.timezone,
      channel: input.channel,
      linkedMemoryId: input.linkedMemoryId,
      isAnniversary: input.isAnniversary,
      status: 'active',
      createdAt: new Date().toISOString(),
    };
    this.db.reminders.push(record);
    this.recordAudit(ownerId, 'reminder_created', 'reminder', record.id, 'success');
    const linkedTitle = record.linkedMemoryId
      ? this.db.memories.find((m) => m.id === record.linkedMemoryId && m.ownerId === ownerId)?.title
      : undefined;
    return { ...record, linkedMemoryTitle: linkedTitle };
  }

  public dismissReminder(ownerId: string, reminderId: string): boolean {
    const rem = this.db.reminders.find((r) => r.id === reminderId && r.ownerId === ownerId);
    if (!rem) return false;
    rem.status = 'dismissed';
    this.recordAudit(ownerId, 'reminder_dismissed', 'reminder', reminderId, 'success');
    return true;
  }

  // Archive Stats & Export & Account Deletion
  public getArchiveStats(ownerId: string) {
    const memories = this.db.memories.filter((m) => m.ownerId === ownerId);
    const photos = this.db.media.filter((m) => m.ownerId === ownerId && m.parentType === 'memory');
    const capsules = this.listCapsules(ownerId);
    const reminders = this.listReminders(ownerId);
    return {
      totalMemories: memories.length,
      totalPhotos: photos.length,
      unlockedCapsulesCount: capsules.filter((c) => c.isReadyToOpen).length,
      lockedCapsulesCount: capsules.filter((c) => !c.isReadyToOpen).length,
      activeRemindersCount: reminders.length,
    };
  }

  public exportOwnerArchive(ownerId: string) {
    const user = this.getUserById(ownerId);
    if (!user) return null;
    const memories = this.listMemories(ownerId);
    const capsules = this.db.capsules
      .filter((c) => c.ownerId === ownerId)
      .map((c) => {
        const summary = this.toCapsuleSummary(c);
        // Never export locked capsule content before UTC unlock instant!
        if (!summary.isReadyToOpen) {
          return summary;
        }
        const media = this.db.media
          .filter((m) => m.ownerId === ownerId && m.parentType === 'capsule' && m.parentId === c.id)
          .map((m) => this.toPublicMedia(m));
        return { ...summary, letter: c.letter, media };
      });
    const reminders = this.listReminders(ownerId);

    this.recordAudit(ownerId, 'archive_exported', 'user', ownerId, 'success');
    return {
      exportedAtUtc: new Date().toISOString(),
      account: user,
      memories,
      timeCapsules: capsules,
      reminders,
    };
  }

  public deleteAccount(ownerId: string): boolean {
    const exists = this.db.users.some((u) => u.id === ownerId);
    if (!exists) return false;

    const ownerMedia = this.db.media.filter((m) => m.ownerId === ownerId);
    for (const item of ownerMedia) {
      this.removeLocalMediaFile(ownerId, item);
    }

    const ownerDir = path.resolve(UPLOADS_DIR, ownerId);
    if (ownerDir.startsWith(UPLOADS_DIR + path.sep) && fs.existsSync(ownerDir)) {
      fs.rmSync(ownerDir, { recursive: true, force: true });
    }

    this.db.users = this.db.users.filter((u) => u.id !== ownerId);
    this.db.memories = this.db.memories.filter((m) => m.ownerId !== ownerId);
    this.db.media = this.db.media.filter((m) => m.ownerId !== ownerId);
    this.db.capsules = this.db.capsules.filter((c) => c.ownerId !== ownerId);
    this.db.reminders = this.db.reminders.filter((r) => r.ownerId !== ownerId);
    this.db.sessions = this.db.sessions.filter((s) => s.userId !== ownerId);
    this.db.idempotency = this.db.idempotency.filter((i) => i.userId !== ownerId);
    this.recordAudit(ownerId, 'account_deleted', 'user', ownerId, 'success');
    return true;
  }
}

export const store = new LifeVaultStore();

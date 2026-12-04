import type {
  ArchiveStats,
  CapsuleSummary,
  CapsuleTimezone,
  GalleryItem,
  MediaAsset,
  Memory,
  MemoryCategory,
  Reminder,
  ReminderChannel,
  UnlockedCapsuleDetail,
  UserProfile,
} from '../types.ts';

let authToken: string | null = null;

// In production (Vercel), API calls must go to the Render backend.
// In development, relative paths work because Express serves both.
const API_BASE =
  typeof import.meta !== 'undefined' && (import.meta as { env?: { VITE_API_URL?: string } }).env?.VITE_API_URL
    ? (import.meta as { env: { VITE_API_URL: string } }).env.VITE_API_URL.replace(/\/$/, '')
    : '';

export class ApiError extends Error {
  status: number;
  code: string;
  details?: Record<string, unknown>;

  constructor(status: number, code: string, message: string, details?: Record<string, unknown>) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function setAuthToken(token: string | null): void {
  authToken = token;
}

export function getAuthToken(): string | null {
  return authToken;
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (authToken) {
    headers.set('Authorization', `Bearer ${authToken}`);
  }
  if (!(init.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const url = `${API_BASE}${path}`;
  const res = await fetch(url, {
    ...init,
    headers,
  });

  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await res.json() : null;

  if (!res.ok) {
    throw new ApiError(
      res.status,
      data?.error || 'REQUEST_FAILED',
      data?.message || `Request failed with status ${res.status}`,
      data ?? undefined,
    );
  }

  return data as T;
}

export interface AuthResponse {
  token: string;
  expiresAtUtc: string;
  user: UserProfile;
  stats: ArchiveStats;
}

export const api = {
  // Auth
  demoLogin(): Promise<AuthResponse> {
    return request<AuthResponse>('/api/auth/demo', { method: 'POST' });
  },

  register(name: string, email: string, password: string): Promise<AuthResponse> {
    return request<AuthResponse>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password }),
    });
  },

  login(email: string, password: string): Promise<AuthResponse> {
    return request<AuthResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
  },

  async logout(): Promise<void> {
    try {
      await request('/api/auth/logout', { method: 'POST' });
    } finally {
      setAuthToken(null);
    }
  },

  me(): Promise<{ user: UserProfile; stats: ArchiveStats; serverTimeUtc: string }> {
    return request('/api/auth/me');
  },

  // Profile & Account
  updateProfile(patch: Partial<UserProfile>): Promise<{ user: UserProfile }> {
    return request('/api/profile', {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
  },

  async exportArchive(): Promise<Blob> {
    const headers = new Headers();
    if (authToken) headers.set('Authorization', `Bearer ${authToken}`);
    const res = await fetch(`${API_BASE}/api/account/export`, { headers });
    if (!res.ok) {
      throw new ApiError(res.status, 'EXPORT_FAILED', 'Unable to export archive right now.');
    }
    return res.blob();
  },

  async deleteAccount(): Promise<void> {
    await request('/api/account', {
      method: 'DELETE',
      body: JSON.stringify({ confirm: true }),
    });
    setAuthToken(null);
  },

  // Memories
  listMemories(params?: { category?: string; year?: string; q?: string }): Promise<{
    memories: Memory[];
    stats: ArchiveStats;
  }> {
    const sp = new URLSearchParams();
    if (params?.category && params.category !== 'All') sp.set('category', params.category);
    if (params?.year && params.year !== 'all') sp.set('year', params.year);
    if (params?.q && params.q.trim()) sp.set('q', params.q.trim());
    const qs = sp.toString();
    return request(`/api/memories${qs ? `?${qs}` : ''}`);
  },

  getMemory(id: string): Promise<{ memory: Memory }> {
    return request(`/api/memories/${encodeURIComponent(id)}`);
  },

  createMemory(
    payload: {
      title: string;
      story: string;
      eventDate: string | null;
      location: string;
      category: MemoryCategory;
    },
    idempotencyKey: string,
  ): Promise<{ memory: Memory; stats: ArchiveStats }> {
    return request('/api/memories', {
      method: 'POST',
      headers: { 'X-Idempotency-Key': idempotencyKey },
      body: JSON.stringify(payload),
    });
  },

  updateMemory(
    id: string,
    payload: {
      title: string;
      story: string;
      eventDate: string | null;
      location: string;
      category: MemoryCategory;
      version: number;
    },
  ): Promise<{ memory: Memory; stats: ArchiveStats }> {
    return request(`/api/memories/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  deleteMemory(id: string): Promise<{ ok: boolean; stats: ArchiveStats }> {
    return request(`/api/memories/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },

  // Media
  uploadMedia(
    file: File,
    parentType: 'memory' | 'capsule',
    parentId: string,
    alt?: string,
  ): Promise<{ media: MediaAsset; stats: ArchiveStats }> {
    const form = new FormData();
    form.append('file', file);
    form.append('parentType', parentType);
    form.append('parentId', parentId);
    if (alt) form.append('alt', alt);
    return request('/api/media/upload', {
      method: 'POST',
      body: form,
    });
  },

  deleteMedia(id: string): Promise<{ ok: boolean; stats: ArchiveStats }> {
    return request(`/api/media/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },

  listGallery(q?: string): Promise<{ items: GalleryItem[]; stats: ArchiveStats }> {
    const qs = q && q.trim() ? `?q=${encodeURIComponent(q.trim())}` : '';
    return request(`/api/gallery${qs}`);
  },

  // Time Capsules
  listCapsules(): Promise<{ capsules: CapsuleSummary[]; serverTimeUtc: string }> {
    return request('/api/capsules');
  },

  openCapsule(id: string): Promise<{ capsule: UnlockedCapsuleDetail; serverTimeUtc: string }> {
    return request(`/api/capsules/${encodeURIComponent(id)}`);
  },

  createCapsule(
    payload: {
      title: string;
      letter: string;
      unlockDate: string;
      unlockTime: string;
      timezone: CapsuleTimezone;
    },
    idempotencyKey: string,
  ): Promise<{ capsule: CapsuleSummary; stats: ArchiveStats }> {
    return request('/api/capsules', {
      method: 'POST',
      headers: { 'X-Idempotency-Key': idempotencyKey },
      body: JSON.stringify(payload),
    });
  },

  deleteCapsule(id: string): Promise<{ ok: boolean; stats: ArchiveStats }> {
    return request(`/api/capsules/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },

  // Reminders
  listReminders(): Promise<{ reminders: Reminder[] }> {
    return request('/api/reminders');
  },

  createReminder(
    payload: {
      title: string;
      date: string;
      time: string;
      timezone: CapsuleTimezone;
      channel: ReminderChannel;
      linkedMemoryId?: string;
      isAnniversary?: boolean;
    },
    idempotencyKey: string,
  ): Promise<{ reminder: Reminder; stats: ArchiveStats }> {
    return request('/api/reminders', {
      method: 'POST',
      headers: { 'X-Idempotency-Key': idempotencyKey },
      body: JSON.stringify(payload),
    });
  },

  dismissReminder(id: string): Promise<{ ok: boolean; stats: ArchiveStats }> {
    return request(`/api/reminders/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },
};

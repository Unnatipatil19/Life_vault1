export type MemoryCategory = 'Milestones' | 'Travel' | 'Family' | 'Career' | 'Uncategorized';

export type TimezoneOption = 'Asia/Kolkata' | 'UTC';
export type CapsuleTimezone = 'IST' | 'UTC';
export type ReminderChannel = 'Email & in-app notification' | 'Email only' | 'In-app only';

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  avatarUrl: string;
  timezone: TimezoneOption;
  language: 'en-IN' | 'en-US';
  theme: 'light' | 'dark';
  notifyEmailReminders: boolean;
  notifyCapsuleUnlock: boolean;
  autoAnniversaryReminders: boolean;
  createdAt: string;
}

export interface MediaAsset {
  id: string;
  ownerId: string;
  parentType: 'memory' | 'capsule';
  parentId: string;
  url: string;
  alt: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
}

export interface Memory {
  id: string;
  ownerId: string;
  title: string;
  story: string;
  eventDate: string | null; // YYYY-MM-DD or null for undated
  location: string;
  category: MemoryCategory;
  version: number;
  createdAt: string;
  updatedAt: string;
  media: MediaAsset[];
}

export interface CapsuleSummary {
  id: string;
  ownerId: string;
  title: string;
  sealedAtUtc: string;
  unlockAtUtc: string;
  timezone: CapsuleTimezone;
  status: 'locked' | 'unlocked';
  attachmentCount: number;
  daysRemaining: number;
  isReadyToOpen: boolean;
}

export interface UnlockedCapsuleDetail extends CapsuleSummary {
  letter: string;
  media: MediaAsset[];
}

export interface Reminder {
  id: string;
  ownerId: string;
  title: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  timezone: CapsuleTimezone;
  channel: ReminderChannel;
  linkedMemoryId?: string;
  linkedMemoryTitle?: string;
  isAnniversary?: boolean;
  status: 'active' | 'due' | 'dismissed';
  createdAt: string;
}

export interface GalleryItem {
  mediaId: string;
  url: string;
  alt: string;
  mimeType: string;
  createdAt: string;
  memoryId: string;
  memoryTitle: string;
  memoryEventDate: string | null;
  memoryCategory: MemoryCategory;
  memoryLocation: string;
}

export interface ArchiveStats {
  totalMemories: number;
  totalPhotos: number;
  unlockedCapsulesCount: number;
  lockedCapsulesCount: number;
  activeRemindersCount: number;
}

export type AppView =
  | 'dashboard'
  | 'timeline'
  | 'gallery'
  | 'capsules'
  | 'reminders'
  | 'memory-detail'
  | 'settings';

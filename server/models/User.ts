import mongoose, { Schema } from 'mongoose';
import type { TimezoneOption } from '../../src/types.ts';
import {
  ALLOWED_TIMEZONES,
  USER_ROLES,
  USER_STATUSES,
  type UserRole,
  type UserStatus,
} from '../constants/index.ts';

export interface UserDoc {
  _id: string;
  name: string;
  email: string;
  passwordHash: string;
  passwordSalt: string;
  role: UserRole;
  status: UserStatus;
  statusReason?: string;
  avatarUrl: string;
  timezone: TimezoneOption;
  language: 'en-IN' | 'en-US';
  theme: 'light' | 'dark';
  notifyEmailReminders: boolean;
  notifyCapsuleUnlock: boolean;
  autoAnniversaryReminders: boolean;
  storageQuotaBytes: number;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<UserDoc>(
  {
    _id: { type: String, required: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 254 },
    passwordHash: { type: String, required: true, select: false },
    passwordSalt: { type: String, required: true, select: false },
    role: { type: String, enum: USER_ROLES, default: 'user', required: true },
    status: { type: String, enum: USER_STATUSES, default: 'active', required: true },
    statusReason: { type: String, trim: true, maxlength: 300 },
    avatarUrl: { type: String, default: '' },
    timezone: { type: String, enum: ALLOWED_TIMEZONES, default: 'Asia/Kolkata' },
    language: { type: String, enum: ['en-IN', 'en-US'], default: 'en-IN' },
    theme: { type: String, enum: ['light', 'dark'], default: 'light' },
    notifyEmailReminders: { type: Boolean, default: true },
    notifyCapsuleUnlock: { type: Boolean, default: true },
    autoAnniversaryReminders: { type: Boolean, default: true },
    storageQuotaBytes: { type: Number, default: 100 * 1024 * 1024 },
  },
  { timestamps: true, versionKey: false },
);

userSchema.index({ status: 1 });

export const UserModel =
  (mongoose.models.User as mongoose.Model<UserDoc>) || mongoose.model<UserDoc>('User', userSchema);

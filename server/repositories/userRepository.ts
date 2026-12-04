import crypto from 'crypto';
import type { TimezoneOption, UserProfile } from '../../src/types.ts';
import type { UserRole, UserStatus } from '../constants/index.ts';
import { UserModel, type UserDoc } from '../models/User.ts';

export const userRepository = {
  toPublicProfile(doc: UserDoc): UserProfile {
    return {
      id: doc._id,
      name: doc.name,
      email: doc.email,
      avatarUrl: doc.avatarUrl,
      timezone: doc.timezone,
      language: doc.language,
      theme: doc.theme,
      notifyEmailReminders: doc.notifyEmailReminders,
      notifyCapsuleUnlock: doc.notifyCapsuleUnlock,
      autoAnniversaryReminders: doc.autoAnniversaryReminders,
      createdAt: doc.createdAt.toISOString(),
    };
  },

  async findByEmailWithAuth(email: string): Promise<UserDoc | null> {
    return UserModel.findOne({ email: email.trim().toLowerCase() })
      .select('+passwordHash +passwordSalt')
      .lean<UserDoc>()
      .exec();
  },

  async findByEmail(email: string): Promise<UserDoc | null> {
    return UserModel.findOne({ email: email.trim().toLowerCase() }).lean<UserDoc>().exec();
  },

  async findByIdRaw(userId: string): Promise<UserDoc | null> {
    return UserModel.findById(userId).lean<UserDoc>().exec();
  },

  async createUser(input: {
    id?: string;
    name: string;
    email: string;
    passwordHash: string;
    passwordSalt: string;
    role?: UserRole;
    avatarUrl?: string;
    timezone?: TimezoneOption;
    language?: 'en-IN' | 'en-US';
    createdAt?: Date;
  }): Promise<UserDoc> {
    const doc = await UserModel.create({
      _id: input.id ?? `usr_${crypto.randomUUID()}`,
      name: input.name.trim(),
      email: input.email.trim().toLowerCase(),
      passwordHash: input.passwordHash,
      passwordSalt: input.passwordSalt,
      role: input.role ?? 'user',
      status: 'active',
      avatarUrl: input.avatarUrl ?? '',
      timezone: input.timezone ?? 'Asia/Kolkata',
      language: input.language ?? 'en-IN',
      ...(input.createdAt ? { createdAt: input.createdAt, updatedAt: input.createdAt } : {}),
    });
    return doc.toObject();
  },

  async updateProfile(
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
  ): Promise<UserDoc | null> {
    const update: Record<string, unknown> = {};
    if (typeof patch.name === 'string' && patch.name.trim()) update.name = patch.name.trim().slice(0, 80);
    if (patch.timezone) update.timezone = patch.timezone;
    if (patch.language) update.language = patch.language;
    if (patch.theme) update.theme = patch.theme;
    if (typeof patch.notifyEmailReminders === 'boolean')
      update.notifyEmailReminders = patch.notifyEmailReminders;
    if (typeof patch.notifyCapsuleUnlock === 'boolean')
      update.notifyCapsuleUnlock = patch.notifyCapsuleUnlock;
    if (typeof patch.autoAnniversaryReminders === 'boolean')
      update.autoAnniversaryReminders = patch.autoAnniversaryReminders;

    return UserModel.findOneAndUpdate(
      { _id: userId, status: 'active' },
      { $set: update },
      { returnDocument: 'after' },
    )
      .lean<UserDoc>()
      .exec();
  },

  async updatePassword(userId: string, passwordHash: string, passwordSalt: string): Promise<void> {
    await UserModel.updateOne({ _id: userId }, { $set: { passwordHash, passwordSalt } }).exec();
  },

  async updateStatus(userId: string, status: UserStatus, reason?: string): Promise<UserDoc | null> {
    return UserModel.findByIdAndUpdate(
      userId,
      { $set: { status, statusReason: reason ?? '' } },
      { returnDocument: 'after' },
    )
      .lean<UserDoc>()
      .exec();
  },

  async deleteById(userId: string): Promise<boolean> {
    const res = await UserModel.deleteOne({ _id: userId }).exec();
    return res.deletedCount > 0;
  },

  async countByStatus(): Promise<Record<string, number>> {
    const agg = await UserModel.aggregate<{ _id: string; count: number }>([
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]).exec();
    const counts: Record<string, number> = { active: 0, suspended: 0, deletion_pending: 0 };
    for (const row of agg) counts[row._id] = row.count;
    return counts;
  },
};

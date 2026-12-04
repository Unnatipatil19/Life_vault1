import crypto from 'crypto';
import type { CapsuleTimezone } from '../../src/types.ts';
import { TimeCapsuleModel, type TimeCapsuleDoc } from '../models/TimeCapsule.ts';

export type TimeCapsuleSummaryDoc = Omit<TimeCapsuleDoc, 'letter'>;

export const capsuleRepository = {
  async listSummariesByOwner(ownerId: string): Promise<TimeCapsuleSummaryDoc[]> {
    return TimeCapsuleModel.find({ ownerId })
      .select({ letter: 0 })
      .sort({ unlockAtUtc: 1 })
      .lean<TimeCapsuleSummaryDoc[]>()
      .exec();
  },

  async findSummaryByIdForOwner(
    ownerId: string,
    capsuleId: string,
  ): Promise<TimeCapsuleSummaryDoc | null> {
    return TimeCapsuleModel.findOne({ _id: capsuleId, ownerId })
      .select({ letter: 0 })
      .lean<TimeCapsuleSummaryDoc>()
      .exec();
  },

  async findFullByIdForOwner(ownerId: string, capsuleId: string): Promise<TimeCapsuleDoc | null> {
    return TimeCapsuleModel.findOne({ _id: capsuleId, ownerId }).lean<TimeCapsuleDoc>().exec();
  },

  async createForOwner(
    ownerId: string,
    input: {
      id?: string;
      title: string;
      letter: string;
      sealedAtUtc?: Date;
      unlockAtUtc: Date;
      timezone: CapsuleTimezone;
      createdAt?: Date;
    },
  ): Promise<TimeCapsuleSummaryDoc> {
    const sealedAtUtc = input.sealedAtUtc ?? new Date();
    const doc = await TimeCapsuleModel.create({
      _id: input.id ?? `cap_${crypto.randomUUID()}`,
      ownerId,
      title: input.title.trim(),
      letter: input.letter.trim(),
      sealedAtUtc,
      unlockAtUtc: input.unlockAtUtc,
      timezone: input.timezone,
      unlockNotifiedAt: null,
      ...(input.createdAt ? { createdAt: input.createdAt, updatedAt: input.createdAt } : {}),
    });
    const obj = doc.toObject();
    const { letter: _omitted, ...summary } = obj;
    return summary;
  },

  async deleteForOwner(ownerId: string, capsuleId: string): Promise<boolean> {
    const res = await TimeCapsuleModel.deleteOne({ _id: capsuleId, ownerId }).exec();
    return res.deletedCount > 0;
  },

  async deleteAllForOwner(ownerId: string): Promise<void> {
    await TimeCapsuleModel.deleteMany({ ownerId }).exec();
  },

  async findNewlyUnlockedForNotification(now: Date, limit = 50): Promise<TimeCapsuleSummaryDoc[]> {
    return TimeCapsuleModel.find({
      unlockAtUtc: { $lte: now },
      unlockNotifiedAt: null,
    })
      .select({ letter: 0 })
      .limit(limit)
      .lean<TimeCapsuleSummaryDoc[]>()
      .exec();
  },

  async markUnlockNotified(capsuleId: string, now: Date): Promise<void> {
    await TimeCapsuleModel.updateOne(
      { _id: capsuleId, unlockNotifiedAt: null },
      { $set: { unlockNotifiedAt: now } },
    ).exec();
  },
};

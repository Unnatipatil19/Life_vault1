import crypto from 'crypto';
import type { CapsuleTimezone, ReminderChannel } from '../../src/types.ts';
import { ReminderModel, type ReminderDoc } from '../models/Reminder.ts';

export const reminderRepository = {
  async listActiveByOwner(ownerId: string): Promise<ReminderDoc[]> {
    return ReminderModel.find({ ownerId, status: { $ne: 'dismissed' } })
      .sort({ date: 1, time: 1 })
      .lean<ReminderDoc[]>()
      .exec();
  },

  async findByIdForOwner(ownerId: string, reminderId: string): Promise<ReminderDoc | null> {
    return ReminderModel.findOne({ _id: reminderId, ownerId }).lean<ReminderDoc>().exec();
  },

  async createForOwner(
    ownerId: string,
    input: {
      id?: string;
      title: string;
      date: string;
      time: string;
      timezone: CapsuleTimezone;
      nextOccurrenceUtc: Date;
      channel: ReminderChannel;
      linkedMemoryId?: string | null;
      isAnniversary?: boolean;
      createdAt?: Date;
    },
  ): Promise<ReminderDoc> {
    const doc = await ReminderModel.create({
      _id: input.id ?? `rem_${crypto.randomUUID()}`,
      ownerId,
      title: input.title.trim(),
      date: input.date,
      time: input.time,
      timezone: input.timezone,
      nextOccurrenceUtc: input.nextOccurrenceUtc,
      channel: input.channel,
      linkedMemoryId: input.linkedMemoryId ?? null,
      isAnniversary: Boolean(input.isAnniversary),
      status: 'active',
      ...(input.createdAt ? { createdAt: input.createdAt, updatedAt: input.createdAt } : {}),
    });
    return doc.toObject();
  },

  async dismissForOwner(ownerId: string, reminderId: string): Promise<boolean> {
    const res = await ReminderModel.updateOne(
      { _id: reminderId, ownerId },
      { $set: { status: 'dismissed' } },
    ).exec();
    return res.matchedCount > 0;
  },

  async deleteAllForOwner(ownerId: string): Promise<void> {
    await ReminderModel.deleteMany({ ownerId }).exec();
  },

  async findDueReminders(now: Date, limit = 50): Promise<ReminderDoc[]> {
    return ReminderModel.find({
      status: 'active',
      nextOccurrenceUtc: { $lte: now },
    })
      .limit(limit)
      .lean<ReminderDoc[]>()
      .exec();
  },

  async markDispatched(reminderId: string): Promise<void> {
    await ReminderModel.updateOne(
      { _id: reminderId, status: { $in: ['active', 'due'] } },
      { $set: { status: 'dispatched' } },
    ).exec();
  },
};

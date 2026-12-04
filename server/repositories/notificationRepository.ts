import crypto from 'crypto';
import {
  NotificationJobModel,
  type NotificationChannelType,
  type NotificationJobDoc,
  type NotificationSourceType,
} from '../models/NotificationJob.ts';

export const notificationRepository = {
  async enqueueIdempotent(input: {
    ownerId: string;
    sourceType: NotificationSourceType;
    sourceId: string;
    channel: NotificationChannelType;
    dedupKey: string;
    subject: string;
    nextAttemptAt?: Date;
  }): Promise<{ created: boolean; job: NotificationJobDoc | null }> {
    const existing = await NotificationJobModel.findOne({ dedupKey: input.dedupKey })
      .lean<NotificationJobDoc>()
      .exec();
    if (existing) {
      return { created: false, job: existing };
    }

    try {
      const doc = await NotificationJobModel.create({
        _id: `ntf_${crypto.randomUUID()}`,
        ownerId: input.ownerId,
        sourceType: input.sourceType,
        sourceId: input.sourceId,
        channel: input.channel,
        dedupKey: input.dedupKey,
        subject: input.subject.slice(0, 200),
        status: 'queued',
        attempts: 0,
        maxAttempts: 3,
        nextAttemptAt: input.nextAttemptAt ?? new Date(),
      });
      return { created: true, job: doc.toObject() };
    } catch (err: unknown) {
      // Handle race on unique dedupKey cleanly
      if (typeof err === 'object' && err !== null && 'code' in err && (err as { code: number }).code === 11000) {
        const dupe = await NotificationJobModel.findOne({ dedupKey: input.dedupKey })
          .lean<NotificationJobDoc>()
          .exec();
        return { created: false, job: dupe };
      }
      throw err;
    }
  },

  async claimNextRunnable(now: Date): Promise<NotificationJobDoc | null> {
    return NotificationJobModel.findOneAndUpdate(
      {
        status: { $in: ['queued', 'failed'] },
        nextAttemptAt: { $lte: now },
      },
      {
        $set: { status: 'processing' },
        $inc: { attempts: 1 },
      },
      { sort: { nextAttemptAt: 1 }, returnDocument: 'after' },
    )
      .lean<NotificationJobDoc>()
      .exec();
  },

  async markDelivered(jobId: string): Promise<void> {
    await NotificationJobModel.updateOne(
      { _id: jobId },
      { $set: { status: 'delivered', deliveredAt: new Date(), lastError: null } },
    ).exec();
  },

  async markSuppressed(jobId: string, reason: string): Promise<void> {
    await NotificationJobModel.updateOne(
      { _id: jobId },
      { $set: { status: 'suppressed', lastError: reason } },
    ).exec();
  },

  async markRetryOrDeadLetter(
    jobId: string,
    attempts: number,
    maxAttempts: number,
    errorMessage: string,
  ): Promise<'failed' | 'dead_letter'> {
    const exhausted = attempts >= maxAttempts;
    const status = exhausted ? 'dead_letter' : 'failed';
    const backoffMs = Math.min(60_000 * Math.pow(2, Math.max(0, attempts - 1)), 15 * 60_000);
    await NotificationJobModel.updateOne(
      { _id: jobId },
      {
        $set: {
          status,
          lastError: errorMessage.slice(0, 300),
          nextAttemptAt: new Date(Date.now() + backoffMs),
        },
      },
    ).exec();
    return status;
  },

  async listInAppForOwner(ownerId: string): Promise<NotificationJobDoc[]> {
    return NotificationJobModel.find({
      ownerId,
      channel: 'in_app',
      status: 'delivered',
      dismissedAt: null,
    })
      .sort({ deliveredAt: -1 })
      .limit(50)
      .lean<NotificationJobDoc[]>()
      .exec();
  },

  async dismissInAppForOwner(ownerId: string, jobId: string): Promise<boolean> {
    const res = await NotificationJobModel.updateOne(
      { _id: jobId, ownerId, channel: 'in_app' },
      { $set: { dismissedAt: new Date() } },
    ).exec();
    return res.matchedCount > 0;
  },

  async deleteAllForOwner(ownerId: string): Promise<void> {
    await NotificationJobModel.deleteMany({ ownerId }).exec();
  },

  async countByStatus(): Promise<Record<string, number>> {
    const agg = await NotificationJobModel.aggregate<{ _id: string; count: number }>([
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]).exec();
    const result: Record<string, number> = {
      queued: 0,
      processing: 0,
      delivered: 0,
      suppressed: 0,
      failed: 0,
      dead_letter: 0,
    };
    for (const row of agg) result[row._id] = row.count;
    return result;
  },
};

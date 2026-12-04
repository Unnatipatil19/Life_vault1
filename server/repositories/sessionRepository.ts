import crypto from 'crypto';
import { SESSION_TTL_MS } from '../constants/index.ts';
import { SessionModel, type SessionDoc } from '../models/Session.ts';

export const sessionRepository = {
  async createSession(userId: string): Promise<SessionDoc> {
    const doc = await SessionModel.create({
      _id: `ses_${crypto.randomUUID()}`,
      userId,
      expiresAt: new Date(Date.now() + SESSION_TTL_MS),
      revokedAt: null,
    });
    return doc.toObject();
  },

  async findValidSession(sessionId: string, userId: string): Promise<SessionDoc | null> {
    return SessionModel.findOne({
      _id: sessionId,
      userId,
      revokedAt: null,
      expiresAt: { $gt: new Date() },
    })
      .lean<SessionDoc>()
      .exec();
  },

  async revokeSession(sessionId: string, userId?: string): Promise<void> {
    const filter: Record<string, unknown> = { _id: sessionId };
    if (userId) filter.userId = userId;
    await SessionModel.updateOne(filter, { $set: { revokedAt: new Date() } }).exec();
  },

  async revokeAllForUser(userId: string): Promise<void> {
    await SessionModel.updateMany(
      { userId, revokedAt: null },
      { $set: { revokedAt: new Date() } },
    ).exec();
  },

  async countActive(): Promise<number> {
    return SessionModel.countDocuments({
      revokedAt: null,
      expiresAt: { $gt: new Date() },
    }).exec();
  },
};

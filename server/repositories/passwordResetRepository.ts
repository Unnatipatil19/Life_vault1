import crypto from 'crypto';
import { PASSWORD_RESET_TTL_MS } from '../constants/index.ts';
import { PasswordResetTokenModel, type PasswordResetTokenDoc } from '../models/PasswordResetToken.ts';

export const passwordResetRepository = {
  async createToken(userId: string, tokenHash: string): Promise<PasswordResetTokenDoc> {
    await PasswordResetTokenModel.updateMany(
      { userId, usedAt: null },
      { $set: { usedAt: new Date() } },
    ).exec();

    const doc = await PasswordResetTokenModel.create({
      _id: `prt_${crypto.randomUUID()}`,
      userId,
      tokenHash,
      expiresAt: new Date(Date.now() + PASSWORD_RESET_TTL_MS),
      usedAt: null,
    });
    return doc.toObject();
  },

  async consumeValidToken(tokenHash: string): Promise<PasswordResetTokenDoc | null> {
    return PasswordResetTokenModel.findOneAndUpdate(
      {
        tokenHash,
        usedAt: null,
        expiresAt: { $gt: new Date() },
      },
      { $set: { usedAt: new Date() } },
      { returnDocument: 'after' },
    )
      .lean<PasswordResetTokenDoc>()
      .exec();
  },
};

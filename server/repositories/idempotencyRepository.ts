import crypto from 'crypto';
import { IDEMPOTENCY_TTL_MS } from '../constants/index.ts';
import { IdempotencyKeyModel } from '../models/IdempotencyKey.ts';

export const idempotencyRepository = {
  async findResourceId(ownerId: string, endpoint: string, key: string): Promise<string | null> {
    const doc = await IdempotencyKeyModel.findOne({
      ownerId,
      endpoint,
      key,
      expiresAt: { $gt: new Date() },
    })
      .lean<{ resourceId: string }>()
      .exec();
    return doc ? doc.resourceId : null;
  },

  async saveResourceId(
    ownerId: string,
    endpoint: string,
    key: string,
    resourceId: string,
  ): Promise<void> {
    try {
      await IdempotencyKeyModel.create({
        _id: `idm_${crypto.randomUUID()}`,
        ownerId,
        endpoint,
        key,
        resourceId,
        expiresAt: new Date(Date.now() + IDEMPOTENCY_TTL_MS),
      });
    } catch (err: unknown) {
      if (typeof err === 'object' && err !== null && 'code' in err && (err as { code: number }).code === 11000) {
        return;
      }
      throw err;
    }
  },

  async deleteAllForOwner(ownerId: string): Promise<void> {
    await IdempotencyKeyModel.deleteMany({ ownerId }).exec();
  },
};

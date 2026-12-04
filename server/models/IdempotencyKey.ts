import mongoose, { Schema } from 'mongoose';

export interface IdempotencyKeyDoc {
  _id: string;
  ownerId: string;
  endpoint: string;
  key: string;
  resourceId: string;
  expiresAt: Date;
  createdAt: Date;
}

const idempotencyKeySchema = new Schema<IdempotencyKeyDoc>(
  {
    _id: { type: String, required: true },
    ownerId: { type: String, required: true },
    endpoint: { type: String, required: true },
    key: { type: String, required: true },
    resourceId: { type: String, required: true },
    expiresAt: { type: Date, required: true },
  },
  {
    collection: 'idempotency_keys',
    timestamps: { createdAt: true, updatedAt: false },
    versionKey: false,
  },
);

idempotencyKeySchema.index({ ownerId: 1, endpoint: 1, key: 1 }, { unique: true });
idempotencyKeySchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const IdempotencyKeyModel =
  (mongoose.models.IdempotencyKey as mongoose.Model<IdempotencyKeyDoc>) ||
  mongoose.model<IdempotencyKeyDoc>('IdempotencyKey', idempotencyKeySchema);

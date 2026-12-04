import mongoose, { Schema } from 'mongoose';
import type { CapsuleTimezone } from '../../src/types.ts';

export interface TimeCapsuleDoc {
  _id: string;
  ownerId: string;
  title: string;
  letter: string;
  sealedAtUtc: Date;
  unlockAtUtc: Date;
  timezone: CapsuleTimezone;
  unlockNotifiedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const timeCapsuleSchema = new Schema<TimeCapsuleDoc>(
  {
    _id: { type: String, required: true },
    ownerId: { type: String, required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    letter: { type: String, required: true, trim: true, maxlength: 20_000 },
    sealedAtUtc: { type: Date, required: true },
    unlockAtUtc: { type: Date, required: true },
    timezone: { type: String, enum: ['IST', 'UTC'], default: 'IST', required: true },
    unlockNotifiedAt: { type: Date, default: null },
  },
  {
    collection: 'time_capsules',
    timestamps: true,
    versionKey: false,
  },
);

timeCapsuleSchema.index({ ownerId: 1, unlockAtUtc: 1 });
timeCapsuleSchema.index({ unlockAtUtc: 1, unlockNotifiedAt: 1 });

export const TimeCapsuleModel =
  (mongoose.models.TimeCapsule as mongoose.Model<TimeCapsuleDoc>) ||
  mongoose.model<TimeCapsuleDoc>('TimeCapsule', timeCapsuleSchema);

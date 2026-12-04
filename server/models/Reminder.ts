import mongoose, { Schema } from 'mongoose';
import type { CapsuleTimezone, ReminderChannel } from '../../src/types.ts';
import { ALLOWED_CHANNELS } from '../constants/index.ts';

export interface ReminderDoc {
  _id: string;
  ownerId: string;
  title: string;
  date: string;
  time: string;
  timezone: CapsuleTimezone;
  nextOccurrenceUtc: Date;
  channel: ReminderChannel;
  linkedMemoryId: string | null;
  isAnniversary: boolean;
  status: 'active' | 'due' | 'dispatched' | 'dismissed';
  createdAt: Date;
  updatedAt: Date;
}

const reminderSchema = new Schema<ReminderDoc>(
  {
    _id: { type: String, required: true },
    ownerId: { type: String, required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    date: { type: String, required: true },
    time: { type: String, required: true },
    timezone: { type: String, enum: ['IST', 'UTC'], default: 'IST', required: true },
    nextOccurrenceUtc: { type: Date, required: true },
    channel: {
      type: String,
      enum: ALLOWED_CHANNELS,
      default: 'Email & in-app notification',
      required: true,
    },
    linkedMemoryId: { type: String, default: null },
    isAnniversary: { type: Boolean, default: false },
    status: {
      type: String,
      enum: ['active', 'due', 'dispatched', 'dismissed'],
      default: 'active',
      required: true,
    },
  },
  { timestamps: true, versionKey: false },
);

reminderSchema.index({ ownerId: 1, status: 1, date: 1 });
reminderSchema.index({ status: 1, nextOccurrenceUtc: 1 });

export const ReminderModel =
  (mongoose.models.Reminder as mongoose.Model<ReminderDoc>) ||
  mongoose.model<ReminderDoc>('Reminder', reminderSchema);

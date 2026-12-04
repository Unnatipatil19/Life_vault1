import mongoose, { Schema } from 'mongoose';

export type NotificationSourceType = 'reminder' | 'capsule_unlock' | 'anniversary';
export type NotificationChannelType = 'email' | 'in_app';
export type NotificationJobStatus =
  | 'queued'
  | 'processing'
  | 'delivered'
  | 'suppressed'
  | 'failed'
  | 'dead_letter';

export interface NotificationJobDoc {
  _id: string;
  ownerId: string;
  sourceType: NotificationSourceType;
  sourceId: string;
  channel: NotificationChannelType;
  dedupKey: string;
  subject: string;
  status: NotificationJobStatus;
  attempts: number;
  maxAttempts: number;
  nextAttemptAt: Date;
  lastError: string | null;
  deliveredAt: Date | null;
  dismissedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const notificationJobSchema = new Schema<NotificationJobDoc>(
  {
    _id: { type: String, required: true },
    ownerId: { type: String, required: true, index: true },
    sourceType: {
      type: String,
      enum: ['reminder', 'capsule_unlock', 'anniversary'],
      required: true,
    },
    sourceId: { type: String, required: true },
    channel: { type: String, enum: ['email', 'in_app'], required: true },
    dedupKey: { type: String, required: true, unique: true },
    subject: { type: String, required: true, maxlength: 200 },
    status: {
      type: String,
      enum: ['queued', 'processing', 'delivered', 'suppressed', 'failed', 'dead_letter'],
      default: 'queued',
      required: true,
    },
    attempts: { type: Number, default: 0, min: 0 },
    maxAttempts: { type: Number, default: 3, min: 1 },
    nextAttemptAt: { type: Date, required: true },
    lastError: { type: String, default: null },
    deliveredAt: { type: Date, default: null },
    dismissedAt: { type: Date, default: null },
  },
  {
    collection: 'notification_jobs',
    timestamps: true,
    versionKey: false,
  },
);

notificationJobSchema.index({ status: 1, nextAttemptAt: 1 });
notificationJobSchema.index({ ownerId: 1, channel: 1, status: 1, dismissedAt: 1 });

export const NotificationJobModel =
  (mongoose.models.NotificationJob as mongoose.Model<NotificationJobDoc>) ||
  mongoose.model<NotificationJobDoc>('NotificationJob', notificationJobSchema);

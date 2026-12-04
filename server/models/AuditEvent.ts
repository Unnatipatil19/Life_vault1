import mongoose, { Schema } from 'mongoose';

export interface AuditEventDoc {
  _id: string;
  actorId: string;
  actorRole: string;
  action: string;
  targetType: string;
  targetId: string;
  outcome: 'success' | 'denied' | 'error';
  reason?: string;
  correlationId?: string;
  timestampUtc: Date;
}

const auditEventSchema = new Schema<AuditEventDoc>(
  {
    _id: { type: String, required: true },
    actorId: { type: String, required: true, index: true },
    actorRole: { type: String, default: 'user', required: true },
    action: { type: String, required: true },
    targetType: { type: String, required: true },
    targetId: { type: String, required: true },
    outcome: { type: String, enum: ['success', 'denied', 'error'], required: true },
    reason: { type: String, maxlength: 300 },
    correlationId: { type: String, maxlength: 80 },
    timestampUtc: { type: Date, default: () => new Date(), required: true },
  },
  {
    collection: 'audit_events',
    versionKey: false,
  },
);

auditEventSchema.index({ timestampUtc: -1 });
auditEventSchema.index({ actorId: 1, timestampUtc: -1 });

export const AuditEventModel =
  (mongoose.models.AuditEvent as mongoose.Model<AuditEventDoc>) ||
  mongoose.model<AuditEventDoc>('AuditEvent', auditEventSchema);

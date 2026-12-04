import crypto from 'crypto';
import { AuditEventModel, type AuditEventDoc } from '../models/AuditEvent.ts';

export const auditRepository = {
  async record(input: {
    actorId: string;
    actorRole?: string;
    action: string;
    targetType: string;
    targetId: string;
    outcome: 'success' | 'denied' | 'error';
    reason?: string;
    correlationId?: string;
  }): Promise<void> {
    await AuditEventModel.create({
      _id: `aud_${crypto.randomUUID()}`,
      actorId: input.actorId,
      actorRole: input.actorRole ?? 'user',
      action: input.action,
      targetType: input.targetType,
      targetId: input.targetId,
      outcome: input.outcome,
      reason: input.reason?.slice(0, 300),
      correlationId: input.correlationId,
      timestampUtc: new Date(),
    });
  },

  async listRecent(options?: {
    page?: number;
    limit?: number;
    outcome?: 'success' | 'denied' | 'error';
  }): Promise<{ events: AuditEventDoc[]; total: number }> {
    const filter: Record<string, unknown> = {};
    if (options?.outcome) filter.outcome = options.outcome;
    const page = Math.max(1, options?.page ?? 1);
    const limit = Math.min(100, Math.max(1, options?.limit ?? 50));

    const [events, total] = await Promise.all([
      AuditEventModel.find(filter)
        .sort({ timestampUtc: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean<AuditEventDoc[]>()
        .exec(),
      AuditEventModel.countDocuments(filter).exec(),
    ]);

    return { events, total };
  },
};

import { logger } from '../../config/logger.ts';
import type { NotificationChannelType, NotificationSourceType } from '../../models/NotificationJob.ts';

export interface NotificationDispatchPayload {
  jobId: string;
  ownerId: string;
  recipientEmail: string;
  channel: NotificationChannelType;
  sourceType: NotificationSourceType;
  sourceId: string;
  subject: string;
}

export interface NotificationProvider {
  send(payload: NotificationDispatchPayload): Promise<void>;
}

export class DefaultNotificationProvider implements NotificationProvider {
  async send(payload: NotificationDispatchPayload): Promise<void> {
    // Provider unselected in PRD OQ-09: records privacy-safe dispatch telemetry.
    // Never log private memory text or capsule letters.
    logger.info('notification_dispatched', {
      jobId: payload.jobId,
      ownerId: payload.ownerId,
      channel: payload.channel,
      sourceType: payload.sourceType,
      sourceId: payload.sourceId,
    });
  }
}

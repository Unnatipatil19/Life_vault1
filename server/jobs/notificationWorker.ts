import { logger } from '../config/logger.ts';
import {
  DefaultNotificationProvider,
  type NotificationProvider,
} from '../integrations/notifications/NotificationProvider.ts';
import type { NotificationChannelType } from '../models/NotificationJob.ts';
import { auditRepository } from '../repositories/auditRepository.ts';
import { capsuleRepository } from '../repositories/capsuleRepository.ts';
import { notificationRepository } from '../repositories/notificationRepository.ts';
import { reminderRepository } from '../repositories/reminderRepository.ts';
import { userRepository } from '../repositories/userRepository.ts';

function channelsForReminder(channelPref: string): NotificationChannelType[] {
  if (channelPref === 'Email only') return ['email'];
  if (channelPref === 'In-app only') return ['in_app'];
  return ['email', 'in_app'];
}

export interface WorkerCycleStats {
  enqueuedReminders: number;
  enqueuedCapsules: number;
  delivered: number;
  suppressed: number;
  retried: number;
  deadLettered: number;
}

export async function enqueueDueWork(now = new Date()): Promise<{
  enqueuedReminders: number;
  enqueuedCapsules: number;
}> {
  let enqueuedReminders = 0;
  let enqueuedCapsules = 0;

  const dueReminders = await reminderRepository.findDueReminders(now);
  for (const rem of dueReminders) {
    const channels = channelsForReminder(rem.channel);
    const sourceType = rem.isAnniversary ? 'anniversary' : 'reminder';
    for (const channel of channels) {
      const { created } = await notificationRepository.enqueueIdempotent({
        ownerId: rem.ownerId,
        sourceType,
        sourceId: rem._id,
        channel,
        dedupKey: `${sourceType}:${rem._id}:${channel}`,
        subject: rem.title,
        nextAttemptAt: now,
      });
      if (created) enqueuedReminders += 1;
    }
    await reminderRepository.markDispatched(rem._id);
  }

  const unlockedCapsules = await capsuleRepository.findNewlyUnlockedForNotification(now);
  for (const cap of unlockedCapsules) {
    for (const channel of ['email', 'in_app'] as const) {
      const { created } = await notificationRepository.enqueueIdempotent({
        ownerId: cap.ownerId,
        sourceType: 'capsule_unlock',
        sourceId: cap._id,
        channel,
        dedupKey: `capsule_unlock:${cap._id}:${channel}`,
        subject: `Time Capsule unlocked: ${cap.title}`,
        nextAttemptAt: now,
      });
      if (created) enqueuedCapsules += 1;
    }
    await capsuleRepository.markUnlockNotified(cap._id, now);
  }

  return { enqueuedReminders, enqueuedCapsules };
}

export async function processNotificationQueue(
  provider: NotificationProvider = new DefaultNotificationProvider(),
  now = new Date(),
  maxBatch = 25,
): Promise<{ delivered: number; suppressed: number; retried: number; deadLettered: number }> {
  let delivered = 0;
  let suppressed = 0;
  let retried = 0;
  let deadLettered = 0;

  for (let i = 0; i < maxBatch; i++) {
    const job = await notificationRepository.claimNextRunnable(now);
    if (!job) break;

    const user = await userRepository.findByIdRaw(job.ownerId);
    if (!user || user.status !== 'active') {
      await notificationRepository.markSuppressed(job._id, 'ACCOUNT_INACTIVE');
      suppressed += 1;
      continue;
    }

    const emailSuppressed =
      job.channel === 'email' &&
      ((job.sourceType === 'capsule_unlock' && !user.notifyCapsuleUnlock) ||
        (job.sourceType !== 'capsule_unlock' && !user.notifyEmailReminders));

    if (emailSuppressed) {
      await notificationRepository.markSuppressed(job._id, 'USER_PREFERENCE_DISABLED');
      suppressed += 1;
      continue;
    }

    try {
      if (job.channel === 'email') {
        await provider.send({
          jobId: job._id,
          ownerId: job.ownerId,
          recipientEmail: user.email,
          channel: job.channel,
          sourceType: job.sourceType,
          sourceId: job.sourceId,
          subject: job.subject,
        });
      }
      await notificationRepository.markDelivered(job._id);
      await auditRepository.record({
        actorId: 'system_worker',
        actorRole: 'system',
        action: 'notification_dispatched',
        targetType: job.sourceType,
        targetId: job.sourceId,
        outcome: 'success',
        reason: job.channel,
      });
      delivered += 1;
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : 'DISPATCH_FAILED';
      const nextStatus = await notificationRepository.markRetryOrDeadLetter(
        job._id,
        job.attempts,
        job.maxAttempts,
        errMsg,
      );
      logger.warn('notification_dispatch_failed', {
        jobId: job._id,
        attempts: job.attempts,
        nextStatus,
        error: errMsg,
      });
      await auditRepository.record({
        actorId: 'system_worker',
        actorRole: 'system',
        action: 'notification_dispatch_failed',
        targetType: job.sourceType,
        targetId: job.sourceId,
        outcome: 'error',
        reason: nextStatus,
      });
      if (nextStatus === 'dead_letter') deadLettered += 1;
      else retried += 1;
    }
  }

  return { delivered, suppressed, retried, deadLettered };
}

export async function runNotificationCycle(
  provider: NotificationProvider = new DefaultNotificationProvider(),
  now = new Date(),
): Promise<WorkerCycleStats> {
  const enqueued = await enqueueDueWork(now);
  const processed = await processNotificationQueue(provider, now);
  return { ...enqueued, ...processed };
}

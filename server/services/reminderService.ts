import type {
  ArchiveStats,
  CapsuleTimezone,
  Reminder,
  ReminderChannel,
} from '../../src/types.ts';
import { ALLOWED_CHANNELS } from '../constants/index.ts';
import type { ReminderDoc } from '../models/Reminder.ts';
import { auditRepository } from '../repositories/auditRepository.ts';
import { idempotencyRepository } from '../repositories/idempotencyRepository.ts';
import { memoryRepository } from '../repositories/memoryRepository.ts';
import { notificationRepository } from '../repositories/notificationRepository.ts';
import { reminderRepository } from '../repositories/reminderRepository.ts';
import { localDateTimeToUtcDate } from '../utils/datetime.ts';
import { statsService } from './statsService.ts';

function toPublicReminder(doc: ReminderDoc, linkedMemoryTitle?: string): Reminder {
  return {
    id: doc._id,
    ownerId: doc.ownerId,
    title: doc.title,
    date: doc.date,
    time: doc.time,
    timezone: doc.timezone,
    channel: doc.channel,
    linkedMemoryId: doc.linkedMemoryId ?? undefined,
    linkedMemoryTitle,
    isAnniversary: doc.isAnniversary,
    status: doc.status === 'dispatched' ? 'due' : doc.status,
    createdAt: doc.createdAt.toISOString(),
  };
}

export const reminderService = {
  async listReminders(ownerId: string): Promise<{ reminders: Reminder[] }> {
    const [docs, { docs: memories }] = await Promise.all([
      reminderRepository.listActiveByOwner(ownerId),
      memoryRepository.listByOwner(ownerId),
    ]);
    const memoryTitles = new Map(memories.map((m) => [m._id, m.title]));
    return {
      reminders: docs.map((r) =>
        toPublicReminder(r, r.linkedMemoryId ? memoryTitles.get(r.linkedMemoryId) : undefined),
      ),
    };
  },

  async createReminder(
    ownerId: string,
    input: {
      title: string;
      date: string;
      time?: string;
      timezone?: CapsuleTimezone;
      channel?: ReminderChannel;
      linkedMemoryId?: string;
      isAnniversary?: boolean;
    },
    idempotencyKey?: string,
    correlationId?: string,
  ): Promise<{ reminder: Reminder; stats: ArchiveStats; deduplicated?: boolean }> {
    if (idempotencyKey) {
      const existingId = await idempotencyRepository.findResourceId(
        ownerId,
        'POST:/api/reminders',
        idempotencyKey,
      );
      if (existingId) {
        const existing = await reminderRepository.findByIdForOwner(ownerId, existingId);
        if (existing) {
          const linked = existing.linkedMemoryId
            ? await memoryRepository.findByIdForOwner(ownerId, existing.linkedMemoryId)
            : null;
          return {
            reminder: toPublicReminder(existing, linked?.title),
            stats: await statsService.getArchiveStats(ownerId),
            deduplicated: true,
          };
        }
      }
    }

    const timeVal = input.time && input.time !== '' ? input.time : '09:00';
    const tz: CapsuleTimezone = input.timezone === 'UTC' ? 'UTC' : 'IST';
    const ch: ReminderChannel =
      input.channel && ALLOWED_CHANNELS.includes(input.channel)
        ? input.channel
        : 'Email & in-app notification';

    let verifiedMemoryId: string | undefined;
    let linkedMemoryTitle: string | undefined;
    if (input.linkedMemoryId) {
      const owned = await memoryRepository.findByIdForOwner(ownerId, input.linkedMemoryId);
      if (owned) {
        verifiedMemoryId = owned._id;
        linkedMemoryTitle = owned.title;
      }
    }

    const nextOccurrenceUtc = localDateTimeToUtcDate(input.date, timeVal, tz);
    const created = await reminderRepository.createForOwner(ownerId, {
      title: input.title,
      date: input.date,
      time: timeVal,
      timezone: tz,
      nextOccurrenceUtc,
      channel: ch,
      linkedMemoryId: verifiedMemoryId,
      isAnniversary: Boolean(input.isAnniversary),
    });

    if (idempotencyKey) {
      await idempotencyRepository.saveResourceId(
        ownerId,
        'POST:/api/reminders',
        idempotencyKey,
        created._id,
      );
    }

    await auditRepository.record({
      actorId: ownerId,
      action: 'reminder_created',
      targetType: 'reminder',
      targetId: created._id,
      outcome: 'success',
      correlationId,
    });

    return {
      reminder: toPublicReminder(created, linkedMemoryTitle),
      stats: await statsService.getArchiveStats(ownerId),
    };
  },

  async dismissReminder(
    ownerId: string,
    reminderId: string,
    correlationId?: string,
  ): Promise<{ ok: true; stats: ArchiveStats }> {
    const dismissed = await reminderRepository.dismissForOwner(ownerId, reminderId);
    if (dismissed) {
      await auditRepository.record({
        actorId: ownerId,
        action: 'reminder_dismissed',
        targetType: 'reminder',
        targetId: reminderId,
        outcome: 'success',
        correlationId,
      });
    }
    return { ok: true, stats: await statsService.getArchiveStats(ownerId) };
  },

  async listInAppNotifications(ownerId: string) {
    const jobs = await notificationRepository.listInAppForOwner(ownerId);
    return jobs.map((j) => ({
      id: j._id,
      sourceType: j.sourceType,
      sourceId: j.sourceId,
      subject: j.subject,
      deliveredAt: j.deliveredAt?.toISOString() ?? j.createdAt.toISOString(),
    }));
  },

  async dismissInAppNotification(ownerId: string, notificationId: string) {
    await notificationRepository.dismissInAppForOwner(ownerId, notificationId);
    return { ok: true };
  },
};

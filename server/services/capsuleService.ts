import type {
  ArchiveStats,
  CapsuleSummary,
  CapsuleTimezone,
  UnlockedCapsuleDetail,
} from '../../src/types.ts';
import { storageAdapter } from '../integrations/storage/LocalObjectStorage.ts';
import { auditRepository } from '../repositories/auditRepository.ts';
import {
  capsuleRepository,
  type TimeCapsuleSummaryDoc,
} from '../repositories/capsuleRepository.ts';
import { idempotencyRepository } from '../repositories/idempotencyRepository.ts';
import { mediaRepository } from '../repositories/mediaRepository.ts';
import { localDateTimeToUtcDate } from '../utils/datetime.ts';
import { ForbiddenError, NotFoundError, ValidationError } from '../utils/errors.ts';
import { mediaService } from './mediaService.ts';
import { statsService } from './statsService.ts';

export function toCapsuleSummary(
  cap: TimeCapsuleSummaryDoc,
  attachmentCount: number,
  nowMs = Date.now(),
): CapsuleSummary {
  const unlockMs = cap.unlockAtUtc.getTime();
  const unlocked = nowMs >= unlockMs;
  const msLeft = Math.max(0, unlockMs - nowMs);
  const daysRemaining = unlocked ? 0 : Math.ceil(msLeft / (1000 * 60 * 60 * 24));

  return {
    id: cap._id,
    ownerId: cap.ownerId,
    title: cap.title,
    sealedAtUtc: cap.sealedAtUtc.toISOString(),
    unlockAtUtc: cap.unlockAtUtc.toISOString(),
    timezone: cap.timezone,
    status: unlocked ? 'unlocked' : 'locked',
    attachmentCount,
    daysRemaining,
    isReadyToOpen: unlocked,
  };
}

export const capsuleService = {
  async listCapsules(ownerId: string): Promise<{ capsules: CapsuleSummary[]; serverTimeUtc: string }> {
    const summaries = await capsuleRepository.listSummariesByOwner(ownerId);
    const nowMs = Date.now();
    const counts = await Promise.all(
      summaries.map((c) => mediaRepository.countByParentForOwner(ownerId, 'capsule', c._id)),
    );

    return {
      capsules: summaries.map((c, idx) => toCapsuleSummary(c, counts[idx] ?? 0, nowMs)),
      serverTimeUtc: new Date(nowMs).toISOString(),
    };
  },

  async openCapsule(
    ownerId: string,
    capsuleId: string,
    correlationId?: string,
  ): Promise<{ capsule: UnlockedCapsuleDetail; serverTimeUtc: string }> {
    const cap = await capsuleRepository.findFullByIdForOwner(ownerId, capsuleId);
    if (!cap) {
      throw new NotFoundError('NOT_FOUND', 'Time Capsule not found.');
    }

    const nowMs = Date.now();
    const serverTimeUtc = new Date(nowMs).toISOString();

    if (nowMs < cap.unlockAtUtc.getTime()) {
      await auditRepository.record({
        actorId: ownerId,
        action: 'capsule_unlock_denied',
        targetType: 'capsule',
        targetId: cap._id,
        outcome: 'denied',
        reason: 'Before UTC unlock instant',
        correlationId,
      });
      throw new ForbiddenError(
        'CAPSULE_LOCKED',
        'This Time Capsule is locked until its scheduled server UTC unlock instant.',
        {
          unlockAtUtc: cap.unlockAtUtc.toISOString(),
          serverTimeUtc,
        },
      );
    }

    const mediaDocs = await mediaRepository.listByParentForOwner(ownerId, 'capsule', cap._id);
    await auditRepository.record({
      actorId: ownerId,
      action: 'capsule_unlocked_viewed',
      targetType: 'capsule',
      targetId: cap._id,
      outcome: 'success',
      correlationId,
    });

    const { letter, ...summaryDoc } = cap;
    return {
      capsule: {
        ...toCapsuleSummary(summaryDoc, mediaDocs.length, nowMs),
        letter,
        media: mediaDocs.map((m) => mediaService.toPublicMedia(m)),
      },
      serverTimeUtc,
    };
  },

  async createCapsule(
    ownerId: string,
    input: {
      title: string;
      letter: string;
      unlockDate: string;
      unlockTime?: string;
      timezone?: CapsuleTimezone;
    },
    idempotencyKey?: string,
    correlationId?: string,
  ): Promise<{ capsule: CapsuleSummary; stats: ArchiveStats; deduplicated?: boolean }> {
    if (idempotencyKey) {
      const existingId = await idempotencyRepository.findResourceId(
        ownerId,
        'POST:/api/capsules',
        idempotencyKey,
      );
      if (existingId) {
        const existing = await capsuleRepository.findSummaryByIdForOwner(ownerId, existingId);
        if (existing) {
          const count = await mediaRepository.countByParentForOwner(ownerId, 'capsule', existing._id);
          return {
            capsule: toCapsuleSummary(existing, count),
            stats: await statsService.getArchiveStats(ownerId),
            deduplicated: true,
          };
        }
      }
    }

    const timeVal = input.unlockTime && input.unlockTime !== '' ? input.unlockTime : '09:00';
    const tz: CapsuleTimezone = input.timezone === 'UTC' ? 'UTC' : 'IST';
    const unlockAtUtc = localDateTimeToUtcDate(input.unlockDate, timeVal, tz);

    if (unlockAtUtc.getTime() <= Date.now()) {
      throw new ValidationError(
        'UNLOCK_MUST_BE_FUTURE',
        'Unlock date and time must be strictly in the future.',
      );
    }

    const created = await capsuleRepository.createForOwner(ownerId, {
      title: input.title,
      letter: input.letter,
      unlockAtUtc,
      timezone: tz,
    });

    if (idempotencyKey) {
      await idempotencyRepository.saveResourceId(
        ownerId,
        'POST:/api/capsules',
        idempotencyKey,
        created._id,
      );
    }

    await auditRepository.record({
      actorId: ownerId,
      action: 'capsule_created',
      targetType: 'capsule',
      targetId: created._id,
      outcome: 'success',
      correlationId,
    });

    return {
      capsule: toCapsuleSummary(created, 0),
      stats: await statsService.getArchiveStats(ownerId),
    };
  },

  async deleteCapsule(
    ownerId: string,
    capsuleId: string,
    correlationId?: string,
  ): Promise<{ ok: true; stats: ArchiveStats }> {
    const deleted = await capsuleRepository.deleteForOwner(ownerId, capsuleId);
    if (deleted) {
      const attached = await mediaRepository.deleteByParentForOwner(ownerId, 'capsule', capsuleId);
      for (const item of attached) {
        if (item.kind === 'local' && item.objectKey) {
          await storageAdapter.deleteObject(ownerId, item.objectKey);
        }
      }
      await auditRepository.record({
        actorId: ownerId,
        action: 'capsule_deleted',
        targetType: 'capsule',
        targetId: capsuleId,
        outcome: 'success',
        correlationId,
      });
    }
    return { ok: true, stats: await statsService.getArchiveStats(ownerId) };
  },
};

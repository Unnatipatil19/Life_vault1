import type { TimezoneOption, UserProfile } from '../../src/types.ts';
import { storageAdapter } from '../integrations/storage/LocalObjectStorage.ts';
import { auditRepository } from '../repositories/auditRepository.ts';
import { capsuleRepository } from '../repositories/capsuleRepository.ts';
import { idempotencyRepository } from '../repositories/idempotencyRepository.ts';
import { mediaRepository } from '../repositories/mediaRepository.ts';
import { memoryRepository } from '../repositories/memoryRepository.ts';
import { notificationRepository } from '../repositories/notificationRepository.ts';
import { reminderRepository } from '../repositories/reminderRepository.ts';
import { sessionRepository } from '../repositories/sessionRepository.ts';
import { userRepository } from '../repositories/userRepository.ts';
import { NotFoundError } from '../utils/errors.ts';
import { toCapsuleSummary } from './capsuleService.ts';
import { mediaService } from './mediaService.ts';
import { memoryService } from './memoryService.ts';
import { reminderService } from './reminderService.ts';

export const accountService = {
  async updateProfile(
    userId: string,
    patch: Partial<{
      name: string;
      timezone: TimezoneOption;
      language: 'en-IN' | 'en-US';
      theme: 'light' | 'dark';
      notifyEmailReminders: boolean;
      notifyCapsuleUnlock: boolean;
      autoAnniversaryReminders: boolean;
    }>,
    correlationId?: string,
  ): Promise<UserProfile> {
    const updated = await userRepository.updateProfile(userId, patch);
    if (!updated) {
      throw new NotFoundError('NOT_FOUND', 'Account not found.');
    }
    await auditRepository.record({
      actorId: userId,
      actorRole: updated.role,
      action: 'settings_updated',
      targetType: 'user',
      targetId: userId,
      outcome: 'success',
      correlationId,
    });
    return userRepository.toPublicProfile(updated);
  },

  async exportOwnerArchive(ownerId: string, correlationId?: string) {
    const user = await userRepository.findByIdRaw(ownerId);
    if (!user || user.status !== 'active') {
      throw new NotFoundError('NOT_FOUND', 'Account not found.');
    }

    const [{ memories }, capsuleSummaries, { reminders }] = await Promise.all([
      memoryService.listMemories(ownerId),
      capsuleRepository.listSummariesByOwner(ownerId),
      reminderService.listReminders(ownerId),
    ]);

    const nowMs = Date.now();
    const timeCapsules = await Promise.all(
      capsuleSummaries.map(async (summaryDoc) => {
        const count = await mediaRepository.countByParentForOwner(ownerId, 'capsule', summaryDoc._id);
        const summary = toCapsuleSummary(summaryDoc, count, nowMs);
        // Never export locked capsule content or media before UTC unlock instant!
        if (!summary.isReadyToOpen) {
          return summary;
        }
        const full = await capsuleRepository.findFullByIdForOwner(ownerId, summaryDoc._id);
        const mediaDocs = await mediaRepository.listByParentForOwner(ownerId, 'capsule', summaryDoc._id);
        return {
          ...summary,
          letter: full?.letter ?? '',
          media: mediaDocs.map((m) => mediaService.toPublicMedia(m)),
        };
      }),
    );

    await auditRepository.record({
      actorId: ownerId,
      actorRole: user.role,
      action: 'archive_exported',
      targetType: 'user',
      targetId: ownerId,
      outcome: 'success',
      correlationId,
    });

    return {
      exportedAtUtc: new Date(nowMs).toISOString(),
      account: userRepository.toPublicProfile(user),
      memories,
      timeCapsules,
      reminders,
    };
  },

  async deleteAccount(ownerId: string, correlationId?: string): Promise<void> {
    const user = await userRepository.findByIdRaw(ownerId);
    if (!user) return;

    await userRepository.updateStatus(ownerId, 'deletion_pending', 'User-requested account deletion');
    await sessionRepository.revokeAllForUser(ownerId);
    await storageAdapter.deleteOwnerNamespace(ownerId);

    await Promise.all([
      mediaRepository.deleteAllForOwner(ownerId),
      memoryRepository.deleteAllForOwner(ownerId),
      capsuleRepository.deleteAllForOwner(ownerId),
      reminderRepository.deleteAllForOwner(ownerId),
      notificationRepository.deleteAllForOwner(ownerId),
      idempotencyRepository.deleteAllForOwner(ownerId),
    ]);

    await userRepository.deleteById(ownerId);
    await auditRepository.record({
      actorId: ownerId,
      actorRole: user.role,
      action: 'account_deleted',
      targetType: 'user',
      targetId: ownerId,
      outcome: 'success',
      correlationId,
    });
  },
};

import type { ArchiveStats } from '../../src/types.ts';
import { capsuleRepository } from '../repositories/capsuleRepository.ts';
import { mediaRepository } from '../repositories/mediaRepository.ts';
import { memoryRepository } from '../repositories/memoryRepository.ts';
import { reminderRepository } from '../repositories/reminderRepository.ts';

export const statsService = {
  async getArchiveStats(ownerId: string): Promise<ArchiveStats> {
    const [totalMemories, totalPhotos, capsules, reminders] = await Promise.all([
      memoryRepository.countByOwner(ownerId),
      mediaRepository.countMemoryMediaForOwner(ownerId),
      capsuleRepository.listSummariesByOwner(ownerId),
      reminderRepository.listActiveByOwner(ownerId),
    ]);

    const nowMs = Date.now();
    let unlockedCapsulesCount = 0;
    let lockedCapsulesCount = 0;
    for (const c of capsules) {
      if (nowMs >= c.unlockAtUtc.getTime()) {
        unlockedCapsulesCount += 1;
      } else {
        lockedCapsulesCount += 1;
      }
    }

    return {
      totalMemories,
      totalPhotos,
      unlockedCapsulesCount,
      lockedCapsulesCount,
      activeRemindersCount: reminders.length,
    };
  },
};

import type { ArchiveStats, Memory, MemoryCategory } from '../../src/types.ts';
import { ALLOWED_CATEGORIES } from '../constants/index.ts';
import { storageAdapter } from '../integrations/storage/LocalObjectStorage.ts';
import type { MemoryDoc } from '../models/Memory.ts';
import { auditRepository } from '../repositories/auditRepository.ts';
import { idempotencyRepository } from '../repositories/idempotencyRepository.ts';
import { mediaRepository } from '../repositories/mediaRepository.ts';
import { memoryRepository, type MemoryListFilters } from '../repositories/memoryRepository.ts';
import { ConflictError, NotFoundError } from '../utils/errors.ts';
import { mediaService } from './mediaService.ts';
import { statsService } from './statsService.ts';

function toPublicMemory(doc: MemoryDoc, media: ReturnType<typeof mediaService.toPublicMedia>[]): Memory {
  return {
    id: doc._id,
    ownerId: doc.ownerId,
    title: doc.title,
    story: doc.story,
    eventDate: doc.eventDate,
    location: doc.location,
    category: doc.category,
    version: doc.version,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
    media,
  };
}

export const memoryService = {
  async listMemories(ownerId: string, filters?: MemoryListFilters): Promise<{
    memories: Memory[];
    stats: ArchiveStats;
    pagination?: { page: number; limit: number; total: number; totalPages: number };
  }> {
    const [{ docs, total }, allMedia, stats] = await Promise.all([
      memoryRepository.listByOwner(ownerId, filters),
      mediaRepository.listAllMemoryMediaForOwner(ownerId),
      statsService.getArchiveStats(ownerId),
    ]);

    const mediaByParent = new Map<string, ReturnType<typeof mediaService.toPublicMedia>[]>();
    for (const m of allMedia) {
      const list = mediaByParent.get(m.parentId) ?? [];
      list.push(mediaService.toPublicMedia(m));
      mediaByParent.set(m.parentId, list);
    }

    const memories = docs.map((doc) => toPublicMemory(doc, mediaByParent.get(doc._id) ?? []));

    if (filters?.page && filters?.limit) {
      return {
        memories,
        stats,
        pagination: {
          page: filters.page,
          limit: filters.limit,
          total,
          totalPages: Math.max(1, Math.ceil(total / filters.limit)),
        },
      };
    }

    return { memories, stats };
  },

  async getMemory(ownerId: string, memoryId: string): Promise<Memory> {
    const doc = await memoryRepository.findByIdForOwner(ownerId, memoryId);
    if (!doc) {
      throw new NotFoundError('NOT_FOUND', 'Memory not found.');
    }
    const mediaDocs = await mediaRepository.listByParentForOwner(ownerId, 'memory', doc._id);
    return toPublicMemory(doc, mediaDocs.map((m) => mediaService.toPublicMedia(m)));
  },

  async createMemory(
    ownerId: string,
    input: {
      title: string;
      story?: string;
      eventDate?: string | null;
      location?: string;
      category?: string;
    },
    idempotencyKey?: string,
    correlationId?: string,
  ): Promise<{ memory: Memory; stats: ArchiveStats; deduplicated?: boolean }> {
    if (idempotencyKey) {
      const existingId = await idempotencyRepository.findResourceId(
        ownerId,
        'POST:/api/memories',
        idempotencyKey,
      );
      if (existingId) {
        const existingDoc = await memoryRepository.findByIdForOwner(ownerId, existingId);
        if (existingDoc) {
          const mediaDocs = await mediaRepository.listByParentForOwner(
            ownerId,
            'memory',
            existingDoc._id,
          );
          return {
            memory: toPublicMemory(existingDoc, mediaDocs.map((m) => mediaService.toPublicMedia(m))),
            stats: await statsService.getArchiveStats(ownerId),
            deduplicated: true,
          };
        }
      }
    }

    const cat: MemoryCategory =
      input.category && ALLOWED_CATEGORIES.includes(input.category as MemoryCategory)
        ? (input.category as MemoryCategory)
        : 'Milestones';

    const doc = await memoryRepository.createForOwner(ownerId, {
      title: input.title,
      story: typeof input.story === 'string' ? input.story.slice(0, 10_000) : '',
      eventDate: input.eventDate ? input.eventDate : null,
      location: typeof input.location === 'string' ? input.location.slice(0, 120) : '',
      category: cat,
    });

    if (idempotencyKey) {
      await idempotencyRepository.saveResourceId(ownerId, 'POST:/api/memories', idempotencyKey, doc._id);
    }

    await auditRepository.record({
      actorId: ownerId,
      action: 'memory_created',
      targetType: 'memory',
      targetId: doc._id,
      outcome: 'success',
      correlationId,
    });

    return {
      memory: toPublicMemory(doc, []),
      stats: await statsService.getArchiveStats(ownerId),
    };
  },

  async updateMemory(
    ownerId: string,
    memoryId: string,
    input: {
      title: string;
      story?: string;
      eventDate?: string | null;
      location?: string;
      category?: string;
      version?: number;
    },
    correlationId?: string,
  ): Promise<{ memory: Memory; stats: ArchiveStats }> {
    const cat: MemoryCategory =
      input.category && ALLOWED_CATEGORIES.includes(input.category as MemoryCategory)
        ? (input.category as MemoryCategory)
        : 'Milestones';

    const result = await memoryRepository.updateForOwner(ownerId, memoryId, {
      title: input.title,
      story: typeof input.story === 'string' ? input.story.slice(0, 10_000) : '',
      eventDate: input.eventDate ? input.eventDate : null,
      location: typeof input.location === 'string' ? input.location.slice(0, 120) : '',
      category: cat,
      expectedVersion: input.version,
    });

    if (result.status === 'not_found') {
      throw new NotFoundError('NOT_FOUND', 'Memory not found.');
    }

    if (result.status === 'conflict') {
      const mediaDocs = await mediaRepository.listByParentForOwner(
        ownerId,
        'memory',
        result.current._id,
      );
      throw new ConflictError(
        'VERSION_CONFLICT',
        'This memory was updated elsewhere. Refresh to see the latest version.',
        {
          current: toPublicMemory(result.current, mediaDocs.map((m) => mediaService.toPublicMedia(m))),
        },
      );
    }

    await auditRepository.record({
      actorId: ownerId,
      action: 'memory_updated',
      targetType: 'memory',
      targetId: result.doc._id,
      outcome: 'success',
      correlationId,
    });

    const mediaDocs = await mediaRepository.listByParentForOwner(ownerId, 'memory', result.doc._id);
    return {
      memory: toPublicMemory(result.doc, mediaDocs.map((m) => mediaService.toPublicMedia(m))),
      stats: await statsService.getArchiveStats(ownerId),
    };
  },

  async deleteMemory(
    ownerId: string,
    memoryId: string,
    correlationId?: string,
  ): Promise<{ ok: true; stats: ArchiveStats }> {
    const deleted = await memoryRepository.deleteForOwner(ownerId, memoryId);
    if (deleted) {
      const attached = await mediaRepository.deleteByParentForOwner(ownerId, 'memory', memoryId);
      for (const item of attached) {
        if (item.kind === 'local' && item.objectKey) {
          await storageAdapter.deleteObject(ownerId, item.objectKey);
        }
      }
      await auditRepository.record({
        actorId: ownerId,
        action: 'memory_deleted',
        targetType: 'memory',
        targetId: memoryId,
        outcome: 'success',
        correlationId,
      });
    }
    return { ok: true, stats: await statsService.getArchiveStats(ownerId) };
  },
};

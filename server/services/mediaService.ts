import crypto from 'crypto';
import type { ArchiveStats, GalleryItem, MediaAsset } from '../../src/types.ts';
import { config } from '../config/env.ts';
import { ALLOWED_IMAGE_MIMES } from '../constants/index.ts';
import { storageAdapter } from '../integrations/storage/LocalObjectStorage.ts';
import type { MediaAssetDoc } from '../models/MediaAsset.ts';
import { auditRepository } from '../repositories/auditRepository.ts';
import { capsuleRepository } from '../repositories/capsuleRepository.ts';
import { mediaRepository } from '../repositories/mediaRepository.ts';
import { memoryRepository } from '../repositories/memoryRepository.ts';
import { userRepository } from '../repositories/userRepository.ts';
import { hasValidImageSignature, signMediaAccess } from '../utils/crypto.ts';
import { ForbiddenError, NotFoundError, ValidationError } from '../utils/errors.ts';
import { statsService } from './statsService.ts';

export const mediaService = {
  toPublicMedia(doc: MediaAssetDoc): MediaAsset {
    const url =
      doc.kind === 'external' && doc.externalUrl
        ? doc.externalUrl
        : signMediaAccess(doc._id, doc.ownerId);

    return {
      id: doc._id,
      ownerId: doc.ownerId,
      parentType: doc.parentType,
      parentId: doc.parentId,
      url,
      alt: doc.alt,
      mimeType: doc.mimeType,
      sizeBytes: doc.sizeBytes,
      createdAt: doc.createdAt.toISOString(),
    };
  },

  async uploadMedia(
    ownerId: string,
    input: {
      file?: Express.Multer.File;
      parentType: 'memory' | 'capsule';
      parentId: string;
      alt?: string;
    },
    correlationId?: string,
  ): Promise<{ media: MediaAsset; stats: ArchiveStats }> {
    const { file, parentType, parentId } = input;
    if (!file) {
      throw new ValidationError('MISSING_FILE', 'Please select an image file to upload.');
    }

    const ext = ALLOWED_IMAGE_MIMES[file.mimetype];
    if (!ext || !hasValidImageSignature(file.buffer, file.mimetype)) {
      throw new ValidationError(
        'UNSUPPORTED_TYPE',
        'Only valid JPEG, PNG, or WebP images up to 5 MB are supported.',
      );
    }

    if (!parentId) {
      throw new ValidationError('INVALID_PARENT', 'Parent record ID is required.');
    }

    // Verify ownership of parent record
    if (parentType === 'memory') {
      const owned = await memoryRepository.findByIdForOwner(ownerId, parentId);
      if (!owned) {
        throw new NotFoundError('PARENT_NOT_FOUND', 'Parent memory not found.');
      }
    } else {
      const owned = await capsuleRepository.findSummaryByIdForOwner(ownerId, parentId);
      if (!owned) {
        throw new NotFoundError('PARENT_NOT_FOUND', 'Parent capsule not found.');
      }
    }

    // Enforce per-account storage quota
    const [user, usedBytes] = await Promise.all([
      userRepository.findByIdRaw(ownerId),
      mediaRepository.getTotalStorageBytesForOwner(ownerId),
    ]);
    const quotaBytes = user?.storageQuotaBytes ?? config.accountStorageQuotaBytes;
    if (usedBytes + file.size > quotaBytes) {
      throw new ValidationError(
        'STORAGE_QUOTA_EXCEEDED',
        'Account media storage quota exceeded. Please delete unused media before uploading.',
      );
    }

    const fileName = `${crypto.randomUUID()}.${ext}`;
    const objectKey = await storageAdapter.putObject(ownerId, fileName, file.buffer);

    try {
      const doc = await mediaRepository.create({
        ownerId,
        parentType,
        parentId,
        kind: 'local',
        objectKey,
        alt: input.alt?.slice(0, 200) || 'Attached memory photograph',
        mimeType: file.mimetype,
        sizeBytes: file.size,
      });

      await auditRepository.record({
        actorId: ownerId,
        action: 'media_uploaded',
        targetType: parentType,
        targetId: parentId,
        outcome: 'success',
        correlationId,
      });

      return {
        media: this.toPublicMedia(doc),
        stats: await statsService.getArchiveStats(ownerId),
      };
    } catch (err) {
      // Prevent orphan binary on DB write failure
      await storageAdapter.deleteObject(ownerId, objectKey);
      throw err;
    }
  },

  async deleteMedia(
    ownerId: string,
    mediaId: string,
    correlationId?: string,
  ): Promise<{ ok: true; stats: ArchiveStats }> {
    const deleted = await mediaRepository.deleteByIdForOwner(ownerId, mediaId);
    if (!deleted) {
      throw new NotFoundError('NOT_FOUND', 'Media item not found.');
    }
    if (deleted.kind === 'local' && deleted.objectKey) {
      await storageAdapter.deleteObject(ownerId, deleted.objectKey);
    }
    await auditRepository.record({
      actorId: ownerId,
      action: 'media_deleted',
      targetType: deleted.parentType,
      targetId: deleted.parentId,
      outcome: 'success',
      correlationId,
    });
    return { ok: true, stats: await statsService.getArchiveStats(ownerId) };
  },

  async resolveMediaForDelivery(
    mediaId: string,
    ownerId: string,
    correlationId?: string,
  ): Promise<{
    kind: 'external' | 'local';
    externalUrl?: string;
    filePath?: string;
    mimeType: string;
    isCapsuleMedia: boolean;
  }> {
    const record = await mediaRepository.findByIdForOwner(ownerId, mediaId);
    if (!record) {
      throw new NotFoundError('NOT_FOUND', 'Media not found.');
    }

    if (record.parentType === 'capsule') {
      const capsule = await capsuleRepository.findSummaryByIdForOwner(ownerId, record.parentId);
      if (!capsule) {
        throw new NotFoundError('NOT_FOUND', 'Media not found.');
      }
      if (Date.now() < capsule.unlockAtUtc.getTime()) {
        await auditRepository.record({
          actorId: ownerId,
          action: 'capsule_media_denied',
          targetType: 'capsule',
          targetId: capsule._id,
          outcome: 'denied',
          reason: 'Before UTC unlock instant',
          correlationId,
        });
        throw new ForbiddenError(
          'CAPSULE_LOCKED',
          'Capsule media is sealed until unlock instant.',
        );
      }
    }

    if (record.kind === 'external' && record.externalUrl) {
      return {
        kind: 'external',
        externalUrl: record.externalUrl,
        mimeType: record.mimeType,
        isCapsuleMedia: record.parentType === 'capsule',
      };
    }

    if (!record.objectKey) {
      throw new NotFoundError('NOT_FOUND', 'Media file missing.');
    }

    const filePath = storageAdapter.resolveLocalPath(ownerId, record.objectKey);
    if (!filePath) {
      throw new NotFoundError('NOT_FOUND', 'Media file missing.');
    }

    return {
      kind: 'local',
      filePath,
      mimeType: record.mimeType,
      isCapsuleMedia: record.parentType === 'capsule',
    };
  },

  async listGallery(
    ownerId: string,
    options?: { q?: string; page?: number; limit?: number },
  ): Promise<{
    items: GalleryItem[];
    stats: ArchiveStats;
    pagination?: { page: number; limit: number; total: number; totalPages: number };
  }> {
    const [{ docs: memories }, mediaDocs, stats] = await Promise.all([
      memoryRepository.listByOwner(ownerId),
      mediaRepository.listAllMemoryMediaForOwner(ownerId),
      statsService.getArchiveStats(ownerId),
    ]);

    const memoriesById = new Map(memories.map((m) => [m._id, m]));
    let items: GalleryItem[] = [];

    for (const m of mediaDocs) {
      const parent = memoriesById.get(m.parentId);
      if (!parent) continue;
      items.push({
        mediaId: m._id,
        url: this.toPublicMedia(m).url,
        alt: m.alt,
        mimeType: m.mimeType,
        createdAt: m.createdAt.toISOString(),
        memoryId: parent._id,
        memoryTitle: parent.title,
        memoryEventDate: parent.eventDate,
        memoryCategory: parent.category,
        memoryLocation: parent.location,
      });
    }

    if (options?.q && options.q.trim()) {
      const query = options.q.trim().toLowerCase();
      items = items.filter(
        (i) =>
          i.memoryTitle.toLowerCase().includes(query) ||
          i.memoryCategory.toLowerCase().includes(query) ||
          i.memoryLocation.toLowerCase().includes(query) ||
          i.alt.toLowerCase().includes(query),
      );
    }

    items.sort((a, b) => {
      const da = a.memoryEventDate ?? '';
      const db = b.memoryEventDate ?? '';
      if (da !== db) return db.localeCompare(da);
      return b.createdAt.localeCompare(a.createdAt);
    });

    const total = items.length;
    if (options?.page && options?.limit) {
      const start = (options.page - 1) * options.limit;
      const paged = items.slice(start, start + options.limit);
      return {
        items: paged,
        stats,
        pagination: {
          page: options.page,
          limit: options.limit,
          total,
          totalPages: Math.max(1, Math.ceil(total / options.limit)),
        },
      };
    }

    return { items, stats };
  },
};

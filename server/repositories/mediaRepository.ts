import crypto from 'crypto';
import { MediaAssetModel, type MediaAssetDoc } from '../models/MediaAsset.ts';

export const mediaRepository = {
  async create(input: {
    id?: string;
    ownerId: string;
    parentType: 'memory' | 'capsule';
    parentId: string;
    kind: 'local' | 'external';
    objectKey?: string | null;
    externalUrl?: string | null;
    alt: string;
    mimeType: string;
    sizeBytes: number;
    createdAt?: Date;
  }): Promise<MediaAssetDoc> {
    const doc = await MediaAssetModel.create({
      _id: input.id ?? `med_${crypto.randomUUID()}`,
      ownerId: input.ownerId,
      parentType: input.parentType,
      parentId: input.parentId,
      kind: input.kind,
      objectKey: input.objectKey ?? null,
      externalUrl: input.externalUrl ?? null,
      alt: input.alt || 'Attached memory photograph',
      mimeType: input.mimeType,
      sizeBytes: input.sizeBytes,
      ...(input.createdAt ? { createdAt: input.createdAt } : {}),
    });
    return doc.toObject();
  },

  async findByIdForOwner(ownerId: string, mediaId: string): Promise<MediaAssetDoc | null> {
    return MediaAssetModel.findOne({ _id: mediaId, ownerId }).lean<MediaAssetDoc>().exec();
  },

  async listByParentForOwner(
    ownerId: string,
    parentType: 'memory' | 'capsule',
    parentId: string,
  ): Promise<MediaAssetDoc[]> {
    return MediaAssetModel.find({ ownerId, parentType, parentId })
      .sort({ createdAt: 1 })
      .lean<MediaAssetDoc[]>()
      .exec();
  },

  async listAllMemoryMediaForOwner(ownerId: string): Promise<MediaAssetDoc[]> {
    return MediaAssetModel.find({ ownerId, parentType: 'memory' }).lean<MediaAssetDoc[]>().exec();
  },

  async listAllForOwner(ownerId: string): Promise<MediaAssetDoc[]> {
    return MediaAssetModel.find({ ownerId }).lean<MediaAssetDoc[]>().exec();
  },

  async countByParentForOwner(
    ownerId: string,
    parentType: 'memory' | 'capsule',
    parentId: string,
  ): Promise<number> {
    return MediaAssetModel.countDocuments({ ownerId, parentType, parentId }).exec();
  },

  async countMemoryMediaForOwner(ownerId: string): Promise<number> {
    return MediaAssetModel.countDocuments({ ownerId, parentType: 'memory' }).exec();
  },

  async getTotalStorageBytesForOwner(ownerId: string): Promise<number> {
    const agg = await MediaAssetModel.aggregate<{ total: number }>([
      { $match: { ownerId, kind: 'local' } },
      { $group: { _id: null, total: { $sum: '$sizeBytes' } } },
    ]).exec();
    return agg[0]?.total ?? 0;
  },

  async deleteByIdForOwner(ownerId: string, mediaId: string): Promise<MediaAssetDoc | null> {
    return MediaAssetModel.findOneAndDelete({ _id: mediaId, ownerId }).lean<MediaAssetDoc>().exec();
  },

  async deleteByParentForOwner(
    ownerId: string,
    parentType: 'memory' | 'capsule',
    parentId: string,
  ): Promise<MediaAssetDoc[]> {
    const docs = await MediaAssetModel.find({ ownerId, parentType, parentId }).lean<MediaAssetDoc[]>().exec();
    if (docs.length > 0) {
      await MediaAssetModel.deleteMany({ ownerId, parentType, parentId }).exec();
    }
    return docs;
  },

  async deleteAllForOwner(ownerId: string): Promise<MediaAssetDoc[]> {
    const docs = await MediaAssetModel.find({ ownerId }).lean<MediaAssetDoc[]>().exec();
    if (docs.length > 0) {
      await MediaAssetModel.deleteMany({ ownerId }).exec();
    }
    return docs;
  },
};

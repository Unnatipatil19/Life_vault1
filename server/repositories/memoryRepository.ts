import crypto from 'crypto';
import type { MemoryCategory } from '../../src/types.ts';
import { MemoryModel, type MemoryDoc } from '../models/Memory.ts';

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export interface MemoryListFilters {
  category?: string;
  year?: string;
  q?: string;
  from?: string;
  to?: string;
  location?: string;
  page?: number;
  limit?: number;
}

export const memoryRepository = {
  async listByOwner(
    ownerId: string,
    filters?: MemoryListFilters,
  ): Promise<{ docs: MemoryDoc[]; total: number }> {
    const query: Record<string, unknown> = { ownerId };

    if (filters?.category && filters.category !== 'All') {
      query.category = filters.category;
    }

    if (filters?.year && filters.year !== 'all') {
      if (filters.year === 'undated') {
        query.eventDate = null;
      } else if (/^\d{4}$/.test(filters.year)) {
        query.eventDate = { $regex: `^${filters.year}-` };
      }
    } else if (filters?.from || filters?.to) {
      const range: Record<string, string> = {};
      if (filters.from) range.$gte = filters.from;
      if (filters.to) range.$lte = filters.to;
      query.eventDate = range;
    }

    if (filters?.location && filters.location.trim()) {
      const locRegex = new RegExp(escapeRegex(filters.location.trim()), 'i');
      query.location = locRegex;
    }

    if (filters?.q && filters.q.trim()) {
      const rx = new RegExp(escapeRegex(filters.q.trim()), 'i');
      query.$or = [{ title: rx }, { story: rx }, { location: rx }, { category: rx }];
    }

    const total = await MemoryModel.countDocuments(query).exec();
    const docs = await MemoryModel.find(query).lean<MemoryDoc[]>().exec();

    // Deterministic chronological sort: dated descending first, undated last, tie-break createdAt then _id
    docs.sort((a, b) => {
      if (a.eventDate && !b.eventDate) return -1;
      if (!a.eventDate && b.eventDate) return 1;
      if (a.eventDate && b.eventDate && a.eventDate !== b.eventDate) {
        return b.eventDate.localeCompare(a.eventDate);
      }
      const ca = a.createdAt.toISOString();
      const cb = b.createdAt.toISOString();
      if (ca !== cb) return cb.localeCompare(ca);
      return b._id.localeCompare(a._id);
    });

    if (filters?.page && filters?.limit) {
      const start = (filters.page - 1) * filters.limit;
      return { docs: docs.slice(start, start + filters.limit), total };
    }

    return { docs, total };
  },

  async findByIdForOwner(ownerId: string, memoryId: string): Promise<MemoryDoc | null> {
    return MemoryModel.findOne({ _id: memoryId, ownerId }).lean<MemoryDoc>().exec();
  },

  async createForOwner(
    ownerId: string,
    input: {
      id?: string;
      title: string;
      story: string;
      eventDate: string | null;
      location: string;
      category: MemoryCategory;
      createdAt?: Date;
    },
  ): Promise<MemoryDoc> {
    const doc = await MemoryModel.create({
      _id: input.id ?? `mem_${crypto.randomUUID()}`,
      ownerId,
      title: input.title.trim(),
      story: input.story.trim(),
      eventDate: input.eventDate,
      location: input.location.trim(),
      category: input.category,
      version: 1,
      ...(input.createdAt ? { createdAt: input.createdAt, updatedAt: input.createdAt } : {}),
    });
    return doc.toObject();
  },

  async updateForOwner(
    ownerId: string,
    memoryId: string,
    input: {
      title: string;
      story: string;
      eventDate: string | null;
      location: string;
      category: MemoryCategory;
      expectedVersion?: number;
    },
  ): Promise<{ status: 'ok'; doc: MemoryDoc } | { status: 'not_found' } | { status: 'conflict'; current: MemoryDoc }> {
    const filter: Record<string, unknown> = { _id: memoryId, ownerId };
    if (typeof input.expectedVersion === 'number') {
      filter.version = input.expectedVersion;
    }

    const updated = await MemoryModel.findOneAndUpdate(
      filter,
      {
        $set: {
          title: input.title.trim(),
          story: input.story.trim(),
          eventDate: input.eventDate,
          location: input.location.trim(),
          category: input.category,
        },
        $inc: { version: 1 },
      },
      { returnDocument: 'after' },
    )
      .lean<MemoryDoc>()
      .exec();

    if (updated) {
      return { status: 'ok', doc: updated };
    }

    const existing = await MemoryModel.findOne({ _id: memoryId, ownerId }).lean<MemoryDoc>().exec();
    if (!existing) {
      return { status: 'not_found' };
    }
    return { status: 'conflict', current: existing };
  },

  async deleteForOwner(ownerId: string, memoryId: string): Promise<boolean> {
    const res = await MemoryModel.deleteOne({ _id: memoryId, ownerId }).exec();
    return res.deletedCount > 0;
  },

  async deleteAllForOwner(ownerId: string): Promise<void> {
    await MemoryModel.deleteMany({ ownerId }).exec();
  },

  async countByOwner(ownerId: string): Promise<number> {
    return MemoryModel.countDocuments({ ownerId }).exec();
  },
};

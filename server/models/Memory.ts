import mongoose, { Schema } from 'mongoose';
import type { MemoryCategory } from '../../src/types.ts';
import { ALLOWED_CATEGORIES } from '../constants/index.ts';

export interface MemoryDoc {
  _id: string;
  ownerId: string;
  title: string;
  story: string;
  eventDate: string | null;
  location: string;
  category: MemoryCategory;
  version: number;
  createdAt: Date;
  updatedAt: Date;
}

const memorySchema = new Schema<MemoryDoc>(
  {
    _id: { type: String, required: true },
    ownerId: { type: String, required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 180 },
    story: { type: String, default: '', trim: true, maxlength: 10_000 },
    eventDate: { type: String, default: null },
    location: { type: String, default: '', trim: true, maxlength: 120 },
    category: { type: String, enum: ALLOWED_CATEGORIES, default: 'Milestones', required: true },
    version: { type: Number, default: 1, required: true },
  },
  { timestamps: true, versionKey: false },
);

memorySchema.index({ ownerId: 1, eventDate: -1, createdAt: -1 });
memorySchema.index({ ownerId: 1, category: 1 });

export const MemoryModel =
  (mongoose.models.Memory as mongoose.Model<MemoryDoc>) ||
  mongoose.model<MemoryDoc>('Memory', memorySchema);

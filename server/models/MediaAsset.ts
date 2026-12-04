import mongoose, { Schema } from 'mongoose';

export interface MediaAssetDoc {
  _id: string;
  ownerId: string;
  parentType: 'memory' | 'capsule';
  parentId: string;
  kind: 'local' | 'external';
  objectKey: string | null;
  externalUrl: string | null;
  alt: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: Date;
}

const mediaAssetSchema = new Schema<MediaAssetDoc>(
  {
    _id: { type: String, required: true },
    ownerId: { type: String, required: true, index: true },
    parentType: { type: String, enum: ['memory', 'capsule'], required: true },
    parentId: { type: String, required: true, index: true },
    kind: { type: String, enum: ['local', 'external'], required: true },
    objectKey: { type: String, default: null },
    externalUrl: { type: String, default: null },
    alt: { type: String, default: 'Attached memory photograph', maxlength: 200 },
    mimeType: { type: String, required: true },
    sizeBytes: { type: Number, required: true, min: 0 },
  },
  {
    collection: 'media_assets',
    timestamps: { createdAt: true, updatedAt: false },
    versionKey: false,
  },
);

mediaAssetSchema.index({ ownerId: 1, parentType: 1, parentId: 1 });

export const MediaAssetModel =
  (mongoose.models.MediaAsset as mongoose.Model<MediaAssetDoc>) ||
  mongoose.model<MediaAssetDoc>('MediaAsset', mediaAssetSchema);

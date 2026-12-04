import fs from 'fs';
import path from 'path';
import { config } from '../../config/env.ts';
import type { StorageAdapter } from './StorageAdapter.ts';

export class LocalObjectStorage implements StorageAdapter {
  private readonly baseDir: string;

  constructor(baseDir: string = config.uploadsDir) {
    this.baseDir = path.resolve(baseDir);
  }

  private getOwnerDir(ownerId: string): string {
    const safeOwner = path.basename(ownerId);
    if (!safeOwner || safeOwner !== ownerId) {
      throw new Error('Invalid owner namespace');
    }
    const ownerDir = path.resolve(this.baseDir, safeOwner);
    if (!ownerDir.startsWith(this.baseDir + path.sep)) {
      throw new Error('Invalid storage namespace');
    }
    return ownerDir;
  }

  async putObject(ownerId: string, fileName: string, buffer: Buffer): Promise<string> {
    const ownerDir = this.getOwnerDir(ownerId);
    await fs.promises.mkdir(ownerDir, { recursive: true });
    const safeName = path.basename(fileName);
    const targetPath = path.resolve(ownerDir, safeName);
    if (!targetPath.startsWith(ownerDir + path.sep)) {
      throw new Error('Invalid object key path');
    }
    await fs.promises.writeFile(targetPath, buffer);
    return safeName;
  }

  resolveLocalPath(ownerId: string, objectKey: string): string | null {
    try {
      const ownerDir = this.getOwnerDir(ownerId);
      const safeName = path.basename(objectKey);
      const resolved = path.resolve(ownerDir, safeName);
      if (!resolved.startsWith(ownerDir + path.sep)) return null;
      if (!fs.existsSync(resolved)) return null;
      return resolved;
    } catch {
      return null;
    }
  }

  async deleteObject(ownerId: string, objectKey: string): Promise<void> {
    const resolved = this.resolveLocalPath(ownerId, objectKey);
    if (!resolved) return;
    try {
      await fs.promises.unlink(resolved);
    } catch {
      // Ignore already-deleted file
    }
  }

  async deleteOwnerNamespace(ownerId: string): Promise<void> {
    try {
      const ownerDir = this.getOwnerDir(ownerId);
      if (fs.existsSync(ownerDir)) {
        await fs.promises.rm(ownerDir, { recursive: true, force: true });
      }
    } catch {
      // Ignore cleanup errors
    }
  }
}

export const storageAdapter: StorageAdapter = new LocalObjectStorage();

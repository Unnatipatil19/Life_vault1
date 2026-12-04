export interface StorageAdapter {
  putObject(ownerId: string, fileName: string, buffer: Buffer): Promise<string>;
  resolveLocalPath(ownerId: string, objectKey: string): string | null;
  deleteObject(ownerId: string, objectKey: string): Promise<void>;
  deleteOwnerNamespace(ownerId: string): Promise<void>;
}

import { type StorageService } from './storage.types';

export class S3StorageService implements StorageService {
  async save(): Promise<void> {
    throw new Error('S3 storage is not implemented. Add an S3 client and upload logic here.');
  }

  async delete(): Promise<void> {
    throw new Error('S3 storage is not implemented. Add an S3 client and delete logic here.');
  }

  getPublicUrl(): string {
    throw new Error('S3 storage is not implemented. Configure the bucket URL here.');
  }
}

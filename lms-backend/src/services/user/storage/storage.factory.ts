import { env } from '../../../common/config/env-config';
import { LocalStorageService } from './local-storage.service';
import { S3StorageService } from './s3-storage.service';
import { type StorageService } from './storage.types';

export function createStorageService(): StorageService {
  if (env.STORAGE_DRIVER === 's3') {
    return new S3StorageService();
  }

  return new LocalStorageService();
}

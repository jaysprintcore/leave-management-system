import { ensureDir, remove, writeFile } from 'fs-extra';
import { dirname, extname, isAbsolute, resolve, sep } from 'path';

import { env } from '../../../common/config/env-config';
import { type StorageService } from './storage.types';

const expectedContentTypes: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
};

export class LocalStorageService implements StorageService {
  private readonly rootDirectory = resolve(env.UPLOAD_DIR);

  async save({
    key,
    buffer,
    contentType,
  }: {
    key: string;
    buffer: Buffer;
    contentType: string;
  }): Promise<void> {
    const filePath = this.resolveKey(key);
    if (expectedContentTypes[extname(filePath).toLowerCase()] !== contentType) {
      throw new Error('Storage key extension does not match the image content type');
    }

    await ensureDir(dirname(filePath));
    await writeFile(filePath, buffer, { flag: 'wx' });
  }

  async delete(key: string): Promise<void> {
    await remove(this.resolveKey(key));
  }

  getPublicUrl(key: string): string {
    const encodedKey = key
      .split('/')
      .map(segment => encodeURIComponent(segment))
      .join('/');
    return new URL(`/uploads/${encodedKey}`, env.PUBLIC_BASE_URL).toString();
  }

  private resolveKey(key: string): string {
    const segments = key.replace(/\\/g, '/').split('/');
    if (
      !key ||
      isAbsolute(key) ||
      segments.some(segment => !segment || segment === '.' || segment === '..')
    ) {
      throw new Error('Invalid storage key');
    }

    const filePath = resolve(this.rootDirectory, ...segments);
    if (!filePath.startsWith(`${this.rootDirectory}${sep}`)) {
      throw new Error('Invalid storage key');
    }

    return filePath;
  }
}

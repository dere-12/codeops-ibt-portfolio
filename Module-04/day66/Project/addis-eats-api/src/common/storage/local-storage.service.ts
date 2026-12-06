import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { mkdir, unlink, writeFile } from 'node:fs/promises';
import { dirname, resolve, sep } from 'node:path';
import type { StorageService } from './storage.service';

@Injectable()
export class LocalStorageService implements StorageService {
  private readonly root: string;

  constructor(config: ConfigService) {
    this.root = resolve(config.getOrThrow<string>('UPLOAD_DIR'));
  }

  async put(key: string, body: Buffer, _contentType: string): Promise<void> {
    const fullPath = this.resolvePath(key);

    await mkdir(dirname(fullPath), { recursive: true });
    await writeFile(fullPath, body);
  }

  async delete(key: string): Promise<void> {
    const fullPath = this.resolvePath(key);

    await unlink(fullPath);
  }

  urlFor(key: string): string {
    return `/static/${key}`;
  }

  private resolvePath(key: string): string {
    const fullPath = resolve(this.root, key);
    const rootPrefix = this.root.endsWith(sep)
      ? this.root
      : `${this.root}${sep}`;

    if (!fullPath.startsWith(rootPrefix)) {
      throw new Error('Storage path escapes the upload directory');
    }

    return fullPath;
  }
}

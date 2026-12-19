import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { mkdir, readdir, unlink, writeFile } from 'node:fs/promises';
import { dirname, relative, resolve, sep } from 'node:path';
import type { Dirent } from 'node:fs';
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

    try {
      await unlink(fullPath);
    } catch (error) {
      // A retry after a partial sweep may revisit a file already deleted.
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === 'ENOENT'
      ) {
        return;
      }

      throw error;
    }
  }

  async listKeys(): Promise<string[]> {
    const keys: string[] = [];

    const walk = async (directory: string): Promise<void> => {
      let entries: Dirent[];

      try {
        entries = await readdir(directory, { withFileTypes: true });
      } catch (error) {
        if (
          typeof error === 'object' &&
          error !== null &&
          'code' in error &&
          error.code === 'ENOENT'
        ) {
          return;
        }

        throw error;
      }

      for (const entry of entries) {
        const fullPath = resolve(directory, entry.name);

        if (entry.isDirectory()) {
          await walk(fullPath);
        } else if (entry.isFile()) {
          keys.push(relative(this.root, fullPath).split(sep).join('/'));
        }
      }
    };

    await walk(this.root);
    return keys;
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

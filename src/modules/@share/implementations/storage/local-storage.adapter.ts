import { Inject, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { createWriteStream } from 'fs';
import { ConfigType, registerAs } from '@nestjs/config';
import * as fs from 'fs/promises';
import * as path from 'path';
import { pipeline } from 'stream/promises';
import { v4 as uuidv4 } from 'uuid';
import {
  FileMetadata,
  StorageFolder,
  StorageContract,
} from '../../contracts/storage.contract';
import { configEnv } from '~/@config/env';

export const localStorageConfig = registerAs('localStorage', () => {
  const storagePath = path.join(process.cwd(), './src/assets/storage');
  const port = configEnv().PORT || 4001;
  const publicUrl = `http://localhost:${port}/public`;

  return {
    storagePath,
    publicUrl,
    folderMap: {
      documents: 'documents',
    },
    defaultFolder: 'download',
  };
});

@Injectable()
export class LocalStorageAdapter implements StorageContract {
  private readonly logger = new Logger(LocalStorageAdapter.name);

  constructor(
    @Inject(localStorageConfig.KEY)
    private readonly config: ConfigType<typeof localStorageConfig>,
  ) {
    this.ensureBaseDirectoryExists();
  }

  private async ensureBaseDirectoryExists() {
    try {
      await fs.mkdir(this.config.storagePath, { recursive: true });
    } catch (error) {
      this.logger.error(
        `Failed to create base storage directory: ${this.config.storagePath}`,
        error,
      );
    }
  }

  private getFolderPath(folder?: StorageFolder): string {
    const logicalFolder =
      this.config.folderMap[folder] || this.config.defaultFolder;
    return path.join(this.config.storagePath, logicalFolder);
  }

  private getRelativePath(fullPath: string): string {
    return path.relative(this.config.storagePath, fullPath);
  }

  private sanitizeFileName(fileName: string): string {
    return fileName
      .split('/')
      .map((segment) => segment.replace(/[:\\*?"<>|]/g, '-'))
      .join('/');
  }

  async upload(
    fileBuffer: Buffer,
    fileName: string,
    folder?: StorageFolder,
  ): Promise<{ fileUrl: string; key: string }> {
    const safeName = this.sanitizeFileName(fileName);
    const folderPath = this.getFolderPath(folder);

    const dir = path.dirname(safeName);
    const ext = path.extname(safeName);
    const baseName = path.basename(safeName, ext);

    const uniqueFileName = `${baseName}-${uuidv4()}${ext}`;
    const relativeKey =
      dir === '.' ? uniqueFileName : path.join(dir, uniqueFileName);
    const fullPath = path.join(folderPath, relativeKey);

    await fs.mkdir(path.dirname(fullPath), { recursive: true });
    await fs.writeFile(fullPath, fileBuffer);

    const key = this.getRelativePath(fullPath);
    const fileUrl = `${this.config.publicUrl}/${key.replace(/\\/g, '/')}`;

    return { fileUrl, key };
  }

  async uploadStream(
    stream: NodeJS.ReadableStream,
    fileName: string,
    folder?: StorageFolder,
  ): Promise<{ fileUrl: string; key: string }> {
    const safeName = this.sanitizeFileName(fileName);
    const folderPath = this.getFolderPath(folder);
    const dir = path.dirname(safeName);
    const ext = path.extname(safeName);
    const baseName = path.basename(safeName, ext);
    const uniqueFileName = `${baseName}-${uuidv4()}${ext}`;
    const relativeKey =
      dir === '.' ? uniqueFileName : path.join(dir, uniqueFileName);
    const fullPath = path.join(folderPath, relativeKey);

    await fs.mkdir(path.dirname(fullPath), { recursive: true });
    await pipeline(stream as any, createWriteStream(fullPath));

    const key = this.getRelativePath(fullPath);
    const fileUrl = `${this.config.publicUrl}/${key.replace(/\\/g, '/')}`;
    return { fileUrl, key };
  }

  async getSignedUrl(key: string, _expires?: number): Promise<string> {
    const filePath = path.join(this.config.storagePath, key);
    try {
      await fs.access(filePath);
      return `${this.config.publicUrl}/${key.replace(/\\/g, '/')}`;
    } catch {
      throw new NotFoundException(`File not found for key: ${key}`);
    }
  }

  async download(key: string): Promise<Buffer> {
    const filePath = path.join(this.config.storagePath, key);
    try {
      return await fs.readFile(filePath);
    } catch (error) {
      this.logger.error(`Failed to download file for key: ${key}`, error.stack);
      if (error.code === 'ENOENT') {
        throw new NotFoundException(`File not found for key: ${key}`);
      }
      throw error;
    }
  }

  async listFiles(_folderPath: string): Promise<FileMetadata[]> {
    this.logger.warn('listFiles is not implemented for LocalStorageAdapter');
    return [];
  }
}

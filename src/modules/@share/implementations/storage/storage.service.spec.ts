import { Test, TestingModule } from '@nestjs/testing';
import { StorageContract } from '../../contracts/storage.contract';
import { StorageModule } from './index';
import { LocalStorageAdapter } from './local-storage.adapter';
import * as fs from 'fs/promises';
import * as path from 'path';

describe('StorageModule & LocalStorageAdapter', () => {
  let moduleRef: TestingModule;
  let storageService: StorageContract;

  beforeAll(async () => {
    moduleRef = await Test.createTestingModule({
      imports: [StorageModule],
    }).compile();

    storageService = moduleRef.get<StorageContract>(StorageContract);
  });

  afterAll(async () => {
    // Dọn dẹp file test
    const testStorageDir = path.join(process.cwd(), './src/assets/storage/test');
    await fs.rm(testStorageDir, { recursive: true, force: true }).catch(() => null);
  });

  it('should be defined and resolve to LocalStorageAdapter when S3 config is absent', () => {
    expect(storageService).toBeDefined();
    expect(storageService).toBeInstanceOf(LocalStorageAdapter);
  });

  it('should upload a buffer and return fileUrl and key', async () => {
    const content = Buffer.from('Hello Storage Contract');
    const result = await storageService.upload(content, 'test/hello.txt');

    expect(result).toHaveProperty('fileUrl');
    expect(result).toHaveProperty('key');
    expect(result.key).toContain('hello-');

    // Kiểm tra download lại đúng nội dung
    const downloaded = await storageService.download(result.key);
    expect(downloaded.toString()).toBe('Hello Storage Contract');

    // Kiểm tra getSignedUrl
    const url = await storageService.getSignedUrl(result.key);
    expect(url).toContain(result.key.replace(/\\/g, '/'));
  });
});

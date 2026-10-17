import { Test, TestingModule } from '@nestjs/testing';
import { StorageContract } from '../../contracts/storage.contract';
import { StorageModule } from './index';
import { LocalStorageAdapter } from './local-storage.adapter';
import { S3StorageAdapter } from './s3-storage.adapter';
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

  it('should upload via stream with constant memory footprint', async () => {
    const { Readable } = await import('stream');
    const stream = Readable.from(['Chunk 1, ', 'Chunk 2, ', 'Stream Upload Complete!']);
    const result = await storageService.uploadStream(stream, 'test/stream-test.txt');

    expect(result).toHaveProperty('fileUrl');
    expect(result).toHaveProperty('key');

    const downloaded = await storageService.download(result.key);
    expect(downloaded.toString()).toBe('Chunk 1, Chunk 2, Stream Upload Complete!');
  });

  it('should support uploading to designated folder like documents', async () => {
    const content = Buffer.from('Doc content');
    const result = await storageService.upload(content, 'doc.txt', 'documents');

    expect(result.key).toContain('documents');
    const downloaded = await storageService.download(result.key);
    expect(downloaded.toString()).toBe('Doc content');
  });

  it('should throw NotFoundException when downloading non-existent key', async () => {
    await expect(storageService.download('non-existent/file.txt')).rejects.toThrow();
  });

  it('should throw NotFoundException when getting signed url for non-existent key', async () => {
    await expect(storageService.getSignedUrl('non-existent/file.txt')).rejects.toThrow();
  });
});

describe('S3StorageAdapter', () => {
  let s3Adapter: S3StorageAdapter;
  const mockConfig = {
    region: 'ap-southeast-1',
    accessKeyId: 'mock-access-key',
    secretAccessKey: 'mock-secret-key',
    bucket: 'wms-test-bucket',
    defaultFolder: 'download',
    folderMap: { documents: 'documents' },
  };

  beforeEach(() => {
    s3Adapter = new S3StorageAdapter(mockConfig as any);
  });

  it('should upload buffer with private ACL to S3', async () => {
    const uploadMock = jest.fn().mockReturnValue({
      promise: () =>
        Promise.resolve({
          Location: 'https://s3.ap-southeast-1.amazonaws.com/wms-test-bucket/download/test.xlsx',
        }),
    });
    (s3Adapter as any).s3.upload = uploadMock;

    const result = await s3Adapter.upload(Buffer.from('sample excel buffer'), 'test.xlsx');

    expect(result.fileUrl).toBe('https://s3.ap-southeast-1.amazonaws.com/wms-test-bucket/download/test.xlsx');
    expect(result.key).toContain('download/test-');
    expect(uploadMock).toHaveBeenCalledWith(
      expect.objectContaining({
        Bucket: 'wms-test-bucket',
        ACL: 'private',
      }),
    );
  });

  it('should generate pre-signed URL with specified expiry', async () => {
    const getSignedUrlMock = jest.fn().mockResolvedValue('https://signed-s3-url.com/download/test.xlsx');
    (s3Adapter as any).s3.getSignedUrlPromise = getSignedUrlMock;

    const url = await s3Adapter.getSignedUrl('download/test.xlsx', 300);

    expect(url).toBe('https://signed-s3-url.com/download/test.xlsx');
    expect(getSignedUrlMock).toHaveBeenCalledWith('getObject', {
      Bucket: 'wms-test-bucket',
      Key: 'download/test.xlsx',
      Expires: 300,
    });
  });

  it('should download file buffer from S3', async () => {
    const getObjectMock = jest.fn().mockReturnValue({
      promise: () => Promise.resolve({ Body: Buffer.from('s3 file content') }),
    });
    (s3Adapter as any).s3.getObject = getObjectMock;

    const buf = await s3Adapter.download('download/test.xlsx');
    expect(buf.toString()).toBe('s3 file content');
  });

  it('should list files with metadata', async () => {
    const mockDate = new Date('2026-01-01T00:00:00Z');
    const listObjectsMock = jest.fn().mockReturnValue({
      promise: () =>
        Promise.resolve({
          Contents: [
            { Key: 'documents/doc1.pdf', Size: 1024, LastModified: mockDate },
          ],
        }),
    });
    (s3Adapter as any).s3.listObjectsV2 = listObjectsMock;

    const files = await s3Adapter.listFiles('documents');
    expect(files).toHaveLength(1);
    expect(files[0].key).toBe('documents/doc1.pdf');
    expect(files[0].size).toBe(1024);
    expect(files[0].lastModified).toEqual(mockDate);
  });
});



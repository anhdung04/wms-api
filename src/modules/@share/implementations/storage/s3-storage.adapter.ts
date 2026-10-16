import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigType, registerAs } from '@nestjs/config';
import { S3 } from 'aws-sdk';
import { PutObjectRequest } from 'aws-sdk/clients/s3';
import { v4 as uuidv4 } from 'uuid';
import { configEnv } from '~/@config/env';
import {
  FileMetadata,
  StorageFolder,
  StorageContract,
} from '../../contracts/storage.contract';

export const s3StorageConfig = registerAs('s3Storage', () => {
  const {
    AWS_S3_BUCKET_NAME,
    AWS_S3_REGION,
    AWS_S3_ACCESS_KEY_ID,
    AWS_S3_SECRET_ACCESS_KEY,
    AWS_S3_FOLDER,
    AWS_S3_DOCUMENT_FOLDER,
  } = configEnv();

  return {
    region: AWS_S3_REGION,
    accessKeyId: AWS_S3_ACCESS_KEY_ID,
    secretAccessKey: AWS_S3_SECRET_ACCESS_KEY,
    bucket: AWS_S3_BUCKET_NAME,
    defaultFolder: AWS_S3_FOLDER,
    folderMap: {
      documents: AWS_S3_DOCUMENT_FOLDER,
    },
  };
});

@Injectable()
export class S3StorageAdapter implements StorageContract {
  private readonly s3: S3;
  private readonly logger = new Logger(S3StorageAdapter.name);

  constructor(
    @Inject(s3StorageConfig.KEY)
    private readonly config: ConfigType<typeof s3StorageConfig>,
  ) {
    this.s3 = new S3({
      region: this.config.region,
      accessKeyId: this.config.accessKeyId,
      secretAccessKey: this.config.secretAccessKey,
    });
  }

  private getFolderPath(folder?: StorageFolder): string {
    return this.config.folderMap[folder] || this.config.defaultFolder;
  }

  async upload(
    fileBuffer: Buffer,
    fileName: string,
    folder?: StorageFolder,
  ): Promise<{ fileUrl: string; key: string }> {
    const folderPath = this.getFolderPath(folder);
    const temp = fileName.split('.');
    const ext = temp.length > 1 ? `.${temp.pop()}` : '';
    const name = temp.join('.');
    const key = `${folderPath}/${name}-${uuidv4()}${ext}`;

    const params: PutObjectRequest = {
      Bucket: this.config.bucket,
      Key: key,
      Body: fileBuffer,
      ACL: 'private', // Mặc định private để bảo mật, dùng getSignedUrl để truy cập
    };
    const { Location } = await this.s3.upload(params).promise();
    return { fileUrl: Location, key };
  }

  async uploadStream(
    stream: NodeJS.ReadableStream,
    fileName: string,
    folder?: StorageFolder,
  ): Promise<{ fileUrl: string; key: string }> {
    const folderPath = this.getFolderPath(folder);
    const temp = fileName.split('.');
    const ext = temp.length > 1 ? `.${temp.pop()}` : '';
    const name = temp.join('.');
    const key = `${folderPath}/${name}-${uuidv4()}${ext}`;

    const params: PutObjectRequest = {
      Bucket: this.config.bucket,
      Key: key,
      Body: stream as any,
      ACL: 'private',
    };
    const { Location } = await this.s3.upload(params).promise();
    return { fileUrl: Location, key };
  }

  async getSignedUrl(key: string, expires: number = 3600): Promise<string> {
    const params = {
      Bucket: this.config.bucket,
      Key: key,
      Expires: expires,
    };
    try {
      return await this.s3.getSignedUrlPromise('getObject', params);
    } catch (error) {
      this.logger.error(`Failed to get signed URL for key: ${key}`, error.stack);
      throw error;
    }
  }

  async download(key: string): Promise<Buffer> {
    const params = {
      Bucket: this.config.bucket,
      Key: key,
    };
    const { Body } = await this.s3.getObject(params).promise();
    return Body as Buffer;
  }

  async listFiles(folderPath: string): Promise<FileMetadata[]> {
    const params = {
      Bucket: this.config.bucket,
      Prefix: folderPath,
    };
    const { Contents } = await this.s3.listObjectsV2(params).promise();
    if (!Contents) {
      return [];
    }
    return Contents.map((file) => ({
      key: file.Key,
      size: file.Size,
      lastModified: file.LastModified,
    }));
  }
}

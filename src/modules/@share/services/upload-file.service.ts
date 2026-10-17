import { Inject, Injectable, Logger } from "@nestjs/common";
import { StorageContract } from "../contracts/storage.contract";
import { configEnv } from "~/@config/env";

export interface UploadFileResponse {
  key: string;
  Key: string;
  Location: string;
  fileUrl: string;
  Bucket: string;
  ETag?: string;
  ServerSideEncryption?: string;
}

@Injectable()
export class UploadFileService {
  private readonly logger = new Logger(UploadFileService.name);

  constructor(
    @Inject(StorageContract)
    private readonly storageService: StorageContract,
  ) {}

  async uploadFile(
    file: Buffer | Uint8Array | Blob | string,
    fileName: string,
    _contentType?: string,
    folder: string = "documents",
  ): Promise<UploadFileResponse> {
    const buffer = Buffer.isBuffer(file) ? file : Buffer.from(file as any);
    const result = await this.storageService.upload(buffer, fileName, folder);
    const { AWS_S3_BUCKET_NAME } = configEnv();

    return {
      key: result.key,
      Key: result.key,
      Location: result.fileUrl,
      fileUrl: result.fileUrl,
      Bucket: AWS_S3_BUCKET_NAME || "local-storage",
      ETag: `"${Date.now()}"`,
      ServerSideEncryption: "AES256",
    };
  }

  async uploadMultipleFiles(
    files: Array<{
      file: Buffer | Uint8Array | Blob | string;
      key: string;
      contentType?: string;
    }>,
    folder: string = "documents",
  ): Promise<UploadFileResponse[]> {
    return Promise.all(
      files.map(({ file, key, contentType }) =>
        this.uploadFile(file, key, contentType, folder),
      ),
    );
  }
}


import { Injectable } from "@nestjs/common";
import * as AWS from "aws-sdk";
import { configEnv } from "~/@config/env";

@Injectable()
export class UploadFileService {
  private s3: AWS.S3;
  private LINK_UPLOAD_S3: string;
  private AWS_S3_BUCKET_NAME: string;
  constructor() {
    const {
      AWS_S3_ACCESS_KEY_ID,
      AWS_S3_SECRET_ACCESS_KEY,
      AWS_S3_BUCKET_NAME,
      LINK_UPLOAD_S3,
    } = configEnv();
    this.LINK_UPLOAD_S3 = LINK_UPLOAD_S3;
    this.AWS_S3_BUCKET_NAME = AWS_S3_BUCKET_NAME;
    // Cấu hình AWS SDK
    AWS.config.update({
      accessKeyId: AWS_S3_ACCESS_KEY_ID,
      secretAccessKey: AWS_S3_SECRET_ACCESS_KEY,
      region: "ap-southeast-1", // Thay đổi region theo nhu cầu
    });

    this.s3 = new AWS.S3();
  }

  async uploadFile(
    file: Buffer | Uint8Array | Blob | string,
    key: string,
    contentType?: string,
  ): Promise<AWS.S3.ManagedUpload.SendData> {
    const keyFile = `${this.LINK_UPLOAD_S3}/${key}`;
    const params: AWS.S3.PutObjectRequest = {
      Bucket: this.AWS_S3_BUCKET_NAME,
      Key: keyFile,
      Body: file,
      ContentType: contentType || "application/octet-stream",
      ACL: "public-read", // Có thể thay đổi quyền truy cập
    };

    return this.s3.upload(params).promise();
  }

  async uploadMultipleFiles(
    files: Array<{
      file: Buffer | Uint8Array | Blob | string;
      key: string;
      contentType?: string;
    }>,
  ): Promise<AWS.S3.ManagedUpload.SendData[]> {
    const uploadPromises = files.map(({ file, key, contentType }) =>
      this.uploadFile(file, key, contentType),
    );

    return Promise.all(uploadPromises);
  }
}

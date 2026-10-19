import { Global, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { S3StorageAdapter, s3StorageConfig } from './s3-storage.adapter';
import { LocalStorageAdapter, localStorageConfig } from './local-storage.adapter';
import { StorageContract } from '../../contracts/storage.contract';
import { configEnv } from '~/@config/env';

const storageProvider = {
  provide: StorageContract,
  useFactory: (s3Adapter: S3StorageAdapter, localAdapter: LocalStorageAdapter) => {
    const {
      AWS_S3_BUCKET_NAME,
      AWS_S3_REGION,
      AWS_S3_ACCESS_KEY_ID,
      AWS_S3_SECRET_ACCESS_KEY,
    } = configEnv();
    const hasS3Config = Boolean(
      AWS_S3_BUCKET_NAME &&
        AWS_S3_REGION &&
        AWS_S3_ACCESS_KEY_ID &&
        AWS_S3_SECRET_ACCESS_KEY,
    );

    if (process.env.NODE_ENV === 'local' || !hasS3Config) {
      return localAdapter;
    }
    return s3Adapter;
  },
  inject: [S3StorageAdapter, LocalStorageAdapter],
};

@Global()
@Module({
  imports: [
    ConfigModule.forFeature(s3StorageConfig),
    ConfigModule.forFeature(localStorageConfig),
  ],
  providers: [S3StorageAdapter, LocalStorageAdapter, storageProvider],
  exports: [StorageContract],
})
export class StorageModule {}

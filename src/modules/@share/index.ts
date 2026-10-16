import { Global, MiddlewareConsumer, NestModule } from "@nestjs/common";
import { APP_INTERCEPTOR } from "@nestjs/core";
import { UploadFileService } from "./services";
import { RedisService } from "./services/redis.service";
import { MailService } from "./services/mail.service";
import { ChildModule } from "ape-nestjs-typeorm3-kit";
import { REFIX_MODULE } from "../config-module";
import { PrimaryRepoModule } from "~/domains/primary/primary-repo.module";
import { IdempotencyService } from "./idempotency/idempotency.service";
import { IdempotencyInterceptor } from "~/@systems/interceptors/idempotency.interceptor";

import { StorageModule } from "./implementations/storage";
import { StorageContract } from "./contracts/storage.contract";
import {
  ExcelStreamingExportService,
  PagedExportRunnerService,
} from "./services";

export * from "./contracts";
export * from "./implementations/storage";
export * from "./services/excel-streaming-export.service";
export * from "./services/paged-export-runner.service";

/**
 * ShareModule là Global Aggregator Module.
 * @Global() giúp các Port có thể được Inject (tiêm) ở bất kỳ đâu mà không cần import tường minh.
 */
@Global()
@ChildModule({
  prefix: REFIX_MODULE.share,
  imports: [PrimaryRepoModule, StorageModule],
  providers: [
    UploadFileService,
    RedisService,
    MailService,
    IdempotencyService,
    ExcelStreamingExportService,
    PagedExportRunnerService,
    {
      provide: APP_INTERCEPTOR,
      useClass: IdempotencyInterceptor,
    },
  ],
  exports: [
    UploadFileService,
    RedisService,
    MailService,
    IdempotencyService,
    StorageModule,
    StorageContract,
    ExcelStreamingExportService,
    PagedExportRunnerService,
  ],
  controllers: [],
})
export class ShareModule implements NestModule {
  configure(_consumer: MiddlewareConsumer) {}
}


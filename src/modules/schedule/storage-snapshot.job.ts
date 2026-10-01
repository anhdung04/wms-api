import { Injectable, Logger } from "@nestjs/common";
import { Cron } from "@nestjs/schedule";
import { BillingService } from "../client/billing/billing.service";

/**
 * Daily storage snapshot at 00:05 UTC.
 * Lives in modules/schedule per M8 roadmap; uses BillingService for rates/events.
 */
@Injectable()
export class StorageSnapshotJob {
  private readonly logger = new Logger(StorageSnapshotJob.name);

  constructor(private readonly billingService: BillingService) {}

  @Cron("0 5 0 * * *", { name: "storage-snapshot" })
  async handle(): Promise<void> {
    this.logger.log("Running storage snapshot cron...");
    try {
      const result = await this.billingService.runSystemStorageSnapshots();
      this.logger.log(`Storage snapshot done: ${result.count} event(s)`);
    } catch (error) {
      this.logger.error(
        "Storage snapshot cron failed",
        error instanceof Error ? error.stack : String(error),
      );
    }
  }
}

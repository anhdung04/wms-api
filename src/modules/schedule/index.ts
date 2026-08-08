import { Module } from "@nestjs/common";
import { PrimaryRepoModule } from "~/domains/primary/primary-repo.module";
import { BillingService } from "../client/billing/billing.service";
import { StorageSnapshotJob } from "./storage-snapshot.job";

/**
 * Background jobs (cron). BillingService is provided here for snapshot DI
 * without importing ClientModule (avoids double route registration).
 */
@Module({
  imports: [PrimaryRepoModule],
  providers: [BillingService, StorageSnapshotJob],
})
export class ScheduleJobsModule {}

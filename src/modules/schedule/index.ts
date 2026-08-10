import { Module } from "@nestjs/common";
import { PrimaryRepoModule } from "~/domains/primary/primary-repo.module";
import { BillingService } from "../client/billing/billing.service";
import { StorageSnapshotJob } from "./storage-snapshot.job";
import { OutboxPublisherJob } from "./outbox-publisher.job";

/**
 * Background jobs (cron).
 * BillingService is provided here for snapshot DI without importing ClientModule.
 */
@Module({
  imports: [PrimaryRepoModule],
  providers: [BillingService, StorageSnapshotJob, OutboxPublisherJob],
})
export class ScheduleJobsModule {}

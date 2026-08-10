import { Module } from "@nestjs/common";
import { BullModule } from "@nestjs/bullmq";
import { PrimaryRepoModule } from "~/domains/primary/primary-repo.module";
import { configEnv } from "~/@config/env";
import { WEBHOOK_QUEUE } from "./webhook.constants";
import { WebhookProcessor } from "./webhook.processor";

function redisConnection() {
  const { REDIS_URL } = configEnv();
  if (REDIS_URL) {
    const parsed = new URL(REDIS_URL);
    return {
      host: parsed.hostname,
      port: Number(parsed.port || 6379),
      password: parsed.password || undefined,
      username: parsed.username || undefined,
    };
  }
  return { host: "127.0.0.1", port: 6379 };
}

@Module({
  imports: [
    PrimaryRepoModule,
    BullModule.forRoot({
      connection: redisConnection(),
    }),
    BullModule.registerQueue({
      name: WEBHOOK_QUEUE,
      defaultJobOptions: {
        attempts: 5,
        backoff: { type: "exponential", delay: 2000 },
        removeOnComplete: 1000,
        removeOnFail: 5000,
      },
    }),
  ],
  providers: [WebhookProcessor],
  exports: [BullModule],
})
export class QueueModule {}

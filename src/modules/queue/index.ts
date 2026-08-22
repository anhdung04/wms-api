import { DynamicModule, Logger, Module } from "@nestjs/common";
import { BullModule } from "@nestjs/bullmq";
import { PrimaryRepoModule } from "~/domains/primary/primary-repo.module";
import { configEnv } from "~/@config/env";
import { WEBHOOK_QUEUE } from "./webhook.constants";
import { WebhookProcessor } from "./webhook.processor";

const logger = new Logger("QueueModule");

function redisConnection() {
  const { REDIS_URL } = configEnv();
  if (!REDIS_URL) {
    return null;
  }
  const parsed = new URL(REDIS_URL);
  return {
    host: parsed.hostname,
    port: Number(parsed.port || 6379),
    password: parsed.password || undefined,
    username: parsed.username || undefined,
  };
}

@Module({})
export class QueueModule {
  static forRoot(): DynamicModule {
    const connection = redisConnection();

    if (!connection) {
      logger.warn(
        "REDIS_URL trống — bỏ qua BullMQ/webhook queue. Webhook delivery sẽ không enqueue.",
      );
      return {
        module: QueueModule,
        imports: [PrimaryRepoModule],
        exports: [],
      };
    }

    return {
      module: QueueModule,
      imports: [
        PrimaryRepoModule,
        BullModule.forRoot({ connection }),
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
    };
  }
}

import { Injectable, Logger } from "@nestjs/common";
import { EventEmitter2 } from "@nestjs/event-emitter";
import { Cron } from "@nestjs/schedule";
import { InjectRepo } from "ape-nestjs-typeorm3-kit";
import { NSOutbox } from "~/common/enums";
import { OutboxMessageRepo } from "~/domains/primary";

const BATCH_SIZE = 50;
const MAX_ATTEMPTS = 10;

/** Poll PENDING outbox rows and emit domain events (survives restart). */
@Injectable()
export class OutboxPublisherJob {
  private readonly logger = new Logger(OutboxPublisherJob.name);
  private running = false;

  constructor(
    @InjectRepo(OutboxMessageRepo)
    private readonly outboxRepo: OutboxMessageRepo,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  @Cron("*/5 * * * * *", { name: "outbox-publisher" })
  async handle(): Promise<void> {
    if (this.running) return;
    this.running = true;
    try {
      await this.publishPending();
    } finally {
      this.running = false;
    }
  }

  async publishPending(): Promise<number> {
    const pending = await this.outboxRepo.find({
      where: { status: NSOutbox.EStatus.PENDING },
      order: { createdDate: "ASC" },
      take: BATCH_SIZE,
    });

    let published = 0;
    for (const message of pending) {
      try {
        this.eventEmitter.emit(message.eventName, message.payload);
        message.status = NSOutbox.EStatus.PUBLISHED;
        message.publishedAt = new Date();
        message.attempts += 1;
        message.lastError = null;
        await this.outboxRepo.save(message);
        published += 1;
      } catch (error) {
        message.attempts += 1;
        message.lastError =
          error instanceof Error ? error.message : String(error);
        if (message.attempts >= MAX_ATTEMPTS) {
          message.status = NSOutbox.EStatus.FAILED;
        }
        await this.outboxRepo.save(message);
        this.logger.error(
          `Outbox publish failed id=${message.id} event=${message.eventName}`,
          error instanceof Error ? error.stack : String(error),
        );
      }
    }

    if (published > 0) {
      this.logger.log(`Outbox published ${published} message(s)`);
    }
    return published;
  }
}

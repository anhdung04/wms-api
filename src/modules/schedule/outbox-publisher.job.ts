import { Injectable, Logger } from "@nestjs/common";
import { EventEmitter2 } from "@nestjs/event-emitter";
import { Cron } from "@nestjs/schedule";
import { InjectRepo } from "ape-nestjs-typeorm3-kit";
import { Transactional } from "typeorm-transactional";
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
    let published = 0;
    for (let i = 0; i < BATCH_SIZE; i++) {
      const result = await this.publishNext();
      if (result === "empty") break;
      if (result === "published") published += 1;
    }

    if (published > 0) {
      this.logger.log(`Outbox published ${published} message(s)`);
    }
    return published;
  }

  @Transactional()
  private async publishNext(): Promise<"empty" | "published" | "failed"> {
    const message = await this.outboxRepo
      .createQueryBuilder("m")
      .where("m.status = :status", { status: NSOutbox.EStatus.PENDING })
      .orderBy("m.createdDate", "ASC")
      .setLock("pessimistic_partial_write")
      .getOne();

    if (!message) return "empty";

    try {
      await this.eventEmitter.emitAsync(message.eventName, message.payload);
      message.status = NSOutbox.EStatus.PUBLISHED;
      message.publishedAt = new Date();
      message.attempts += 1;
      message.lastError = null;
      await this.outboxRepo.save(message);
      return "published";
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
      return "failed";
    }
  }
}

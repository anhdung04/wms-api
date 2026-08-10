import { Injectable, Logger } from "@nestjs/common";
import { InjectRepo } from "ape-nestjs-typeorm3-kit";
import { NSOutbox } from "~/common/enums";
import { OutboxMessageRepo } from "~/domains/primary";
import { clientSessionContext } from "~/modules/client/client-session.context";

/**
 * Transactional outbox writer.
 * Domain services enqueue here instead of emitting in-process events,
 * so messages survive process restart until the publisher drains them.
 */
@Injectable()
export class OutboxService {
  private readonly logger = new Logger(OutboxService.name);

  constructor(
    @InjectRepo(OutboxMessageRepo)
    private readonly outboxRepo: OutboxMessageRepo,
  ) {}

  async enqueue(params: {
    eventName: string;
    payload: Record<string, unknown>;
    idempotencyKey: string;
    tenantId?: string;
  }) {
    const tenantId =
      params.tenantId ||
      (params.payload.tenantId as string | undefined) ||
      clientSessionContext.tenantId;

    const existing = await this.outboxRepo.findOne({
      where: { idempotencyKey: params.idempotencyKey },
    });
    if (existing) {
      this.logger.debug(`Outbox skip duplicate ${params.idempotencyKey}`);
      return existing;
    }

    return this.outboxRepo.save(
      this.outboxRepo.create({
        tenantId: tenantId ?? null,
        eventName: params.eventName,
        payload: params.payload,
        idempotencyKey: params.idempotencyKey,
        status: NSOutbox.EStatus.PENDING,
        attempts: 0,
      }),
    );
  }
}

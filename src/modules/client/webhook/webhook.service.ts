import { Injectable, Logger, Optional } from "@nestjs/common";
import { OnEvent } from "@nestjs/event-emitter";
import { InjectQueue } from "@nestjs/bullmq";
import { InjectRepo } from "ape-nestjs-typeorm3-kit";
import { Queue } from "bullmq";
import { Transactional } from "typeorm-transactional";
import { BusinessException } from "~/@systems/exceptions";
import { NSWebhook } from "~/common/enums";
import {
  WebhookDeliveryRepo,
  WebhookEndpointRepo,
} from "~/domains/primary";
import { clientSessionContext } from "../client-session.context";
import {
  WEBHOOK_JOB_DELIVER,
  WEBHOOK_QUEUE,
} from "../../queue/webhook.constants";
import {
  CreateWebhookEndpointDto,
  ListWebhookDeliveryDto,
  ListWebhookEndpointDto,
  UpdateWebhookEndpointDto,
} from "./dto";

@Injectable()
export class WebhookService {
  private readonly logger = new Logger(WebhookService.name);

  constructor(
    @InjectRepo(WebhookEndpointRepo)
    private readonly endpointRepo: WebhookEndpointRepo,
    @InjectRepo(WebhookDeliveryRepo)
    private readonly deliveryRepo: WebhookDeliveryRepo,
    @Optional()
    @InjectQueue(WEBHOOK_QUEUE)
    private readonly webhookQueue?: Queue,
  ) {}

  async listEndpoints(params: ListWebhookEndpointDto) {
    const tenantId = clientSessionContext.tenantId;
    return this.endpointRepo.findPagination(
      { where: { tenantId }, order: { createdDate: "DESC" } },
      { pageIndex: params.pageIndex, pageSize: params.pageSize },
    );
  }

  @Transactional()
  async createEndpoint(dto: CreateWebhookEndpointDto) {
    const tenantId = clientSessionContext.tenantId;
    return this.endpointRepo.save(
      this.endpointRepo.create({
        tenantId,
        url: dto.url,
        events: dto.events,
        secret: dto.secret ?? null,
        description: dto.description ?? null,
        isActive: true,
      }),
    );
  }

  @Transactional()
  async updateEndpoint(id: string, dto: UpdateWebhookEndpointDto) {
    const row = await this.findEndpointOrFail(id);
    if (dto.url !== undefined) row.url = dto.url;
    if (dto.events !== undefined) row.events = dto.events;
    if (dto.isActive !== undefined) row.isActive = dto.isActive;
    if (dto.secret !== undefined) row.secret = dto.secret;
    if (dto.description !== undefined) row.description = dto.description;
    return this.endpointRepo.save(row);
  }

  async listDeliveries(params: ListWebhookDeliveryDto) {
    const tenantId = clientSessionContext.tenantId;
    const where: Record<string, unknown> = { tenantId };
    if (params.webhookEndpointId) {
      where.webhookEndpointId = params.webhookEndpointId;
    }
    return this.deliveryRepo.findPagination(
      { where, order: { createdDate: "DESC" } },
      { pageIndex: params.pageIndex, pageSize: params.pageSize },
    );
  }

  @OnEvent("inbound.received")
  async onInboundReceived(payload: {
    inboundId: string;
    warehouseId: string;
    tenantId?: string;
  }): Promise<void> {
    await this.dispatch(NSWebhook.EEvent.INBOUND_RECEIVED, payload);
  }

  @OnEvent("outbound.shipped")
  async onOutboundShipped(payload: {
    outboundId: string;
    warehouseId: string;
    tenantId?: string;
  }): Promise<void> {
    await this.dispatch(NSWebhook.EEvent.OUTBOUND_SHIPPED, payload);
  }

  /**
   * Create PENDING delivery rows and enqueue BullMQ jobs (retry/backoff).
   * HTTP POST is done by WebhookProcessor — survives restart via Redis queue.
   */
  async dispatch(
    event: NSWebhook.EEvent,
    data: Record<string, unknown>,
    tenantId?: string,
  ): Promise<void> {
    const resolvedTenantId =
      tenantId ||
      (data.tenantId as string | undefined) ||
      clientSessionContext.tenantId;

    if (!resolvedTenantId) {
      this.logger.warn(`Skip webhook ${event}: no tenantId`);
      return;
    }

    const endpoints = await this.endpointRepo.find({
      where: { tenantId: resolvedTenantId, isActive: true },
    });
    const targets = endpoints.filter((ep) => ep.events?.includes(event));
    if (targets.length === 0) return;

    const referenceId =
      (data.inboundId as string | undefined) ||
      (data.outboundId as string | undefined) ||
      "unknown";

    const envelope = {
      event,
      data,
      timestamp: new Date().toISOString(),
    };

    for (const endpoint of targets) {
      // Idempotent: skip if SUCCESS delivery already exists for same endpoint+event+ref
      const existing = await this.deliveryRepo.find({
        where: {
          tenantId: resolvedTenantId,
          webhookEndpointId: endpoint.id,
          event,
          status: NSWebhook.EDeliveryStatus.SUCCESS,
        },
        take: 20,
      });
      const alreadySent = existing.some(
        (row) =>
          (row.payload?.data as Record<string, unknown> | undefined)?.[
            event === NSWebhook.EEvent.INBOUND_RECEIVED
              ? "inboundId"
              : "outboundId"
          ] === referenceId,
      );
      if (alreadySent) {
        this.logger.debug(
          `Skip duplicate webhook ${event} endpoint=${endpoint.id} ref=${referenceId}`,
        );
        continue;
      }

      const delivery = await this.deliveryRepo.save(
        this.deliveryRepo.create({
          tenantId: resolvedTenantId,
          webhookEndpointId: endpoint.id,
          event,
          payload: envelope,
          status: NSWebhook.EDeliveryStatus.PENDING,
          attemptCount: 0,
        }),
      );

      if (!this.webhookQueue) {
        this.logger.warn(
          `BullMQ queue unavailable — delivery ${delivery.id} left PENDING`,
        );
        continue;
      }

      await this.webhookQueue.add(
        WEBHOOK_JOB_DELIVER,
        { deliveryId: delivery.id },
        {
          jobId: `webhook:${delivery.id}`,
          attempts: 5,
          backoff: { type: "exponential", delay: 2000 },
        },
      );
    }
  }

  private async findEndpointOrFail(id: string) {
    const tenantId = clientSessionContext.tenantId;
    const row = await this.endpointRepo.findOne({ where: { id, tenantId } });
    if (!row) throw new BusinessException("Webhook endpoint not found");
    return row;
  }
}

import { Injectable, Logger } from "@nestjs/common";
import { OnEvent } from "@nestjs/event-emitter";
import { InjectRepo } from "ape-nestjs-typeorm3-kit";
import axios from "axios";
import { createHmac } from "crypto";
import { Transactional } from "typeorm-transactional";
import { BusinessException } from "~/@systems/exceptions";
import { NSWebhook } from "~/common/enums";
import {
  WebhookDeliveryRepo,
  WebhookEndpointRepo,
} from "~/domains/primary";
import { clientSessionContext } from "../client-session.context";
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
  }): Promise<void> {
    await this.dispatch(NSWebhook.EEvent.INBOUND_RECEIVED, payload);
  }

  @OnEvent("outbound.shipped")
  async onOutboundShipped(payload: {
    outboundId: string;
    warehouseId: string;
  }): Promise<void> {
    await this.dispatch(NSWebhook.EEvent.OUTBOUND_SHIPPED, payload);
  }

  /**
   * Find active endpoints for event → create delivery rows → HTTP POST attempt.
   * Failures are logged on the delivery row (MVP: no BullMQ retry).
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

    const envelope = {
      event,
      data,
      timestamp: new Date().toISOString(),
    };

    for (const endpoint of targets) {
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

      try {
        const body = JSON.stringify(envelope);
        const headers: Record<string, string> = {
          "Content-Type": "application/json",
          "X-Wms-Event": event,
          "X-Wms-Delivery": delivery.id!,
        };
        if (endpoint.secret) {
          const sig = createHmac("sha256", endpoint.secret)
            .update(body)
            .digest("hex");
          headers["X-Wms-Signature"] = `sha256=${sig}`;
        }

        const response = await axios.post(endpoint.url, envelope, {
          headers,
          timeout: 10_000,
          validateStatus: () => true,
        });

        delivery.attemptCount += 1;
        delivery.responseCode = response.status;
        delivery.responseBody = truncate(
          typeof response.data === "string"
            ? response.data
            : JSON.stringify(response.data),
          2000,
        );

        if (response.status >= 200 && response.status < 300) {
          delivery.status = NSWebhook.EDeliveryStatus.SUCCESS;
          delivery.deliveredAt = new Date();
        } else {
          delivery.status = NSWebhook.EDeliveryStatus.FAILED;
        }
      } catch (error) {
        delivery.attemptCount += 1;
        delivery.status = NSWebhook.EDeliveryStatus.FAILED;
        delivery.responseBody = truncate(
          error instanceof Error ? error.message : String(error),
          2000,
        );
        this.logger.error(
          `Webhook delivery failed endpoint=${endpoint.id} event=${event}`,
          error instanceof Error ? error.stack : String(error),
        );
      }

      await this.deliveryRepo.save(delivery);
    }
  }

  private async findEndpointOrFail(id: string) {
    const tenantId = clientSessionContext.tenantId;
    const row = await this.endpointRepo.findOne({ where: { id, tenantId } });
    if (!row) throw new BusinessException("Webhook endpoint not found");
    return row;
  }
}

function truncate(value: string, max: number): string {
  if (!value) return value;
  return value.length > max ? `${value.slice(0, max)}…` : value;
}

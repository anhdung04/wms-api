import { Processor, WorkerHost } from "@nestjs/bullmq";
import { Logger } from "@nestjs/common";
import { Job } from "bullmq";
import { InjectRepo } from "ape-nestjs-typeorm3-kit";
import axios from "axios";
import { createHmac } from "crypto";
import { NSWebhook } from "~/common/enums";
import {
  WebhookDeliveryRepo,
  WebhookEndpointRepo,
} from "~/domains/primary";
import { WEBHOOK_JOB_DELIVER, WEBHOOK_QUEUE } from "./webhook.constants";

@Processor(WEBHOOK_QUEUE)
export class WebhookProcessor extends WorkerHost {
  private readonly logger = new Logger(WebhookProcessor.name);

  constructor(
    @InjectRepo(WebhookDeliveryRepo)
    private readonly deliveryRepo: WebhookDeliveryRepo,
    @InjectRepo(WebhookEndpointRepo)
    private readonly endpointRepo: WebhookEndpointRepo,
  ) {
    super();
  }

  async process(job: Job<{ deliveryId: string }>): Promise<void> {
    if (job.name !== WEBHOOK_JOB_DELIVER) return;

    const delivery = await this.deliveryRepo.findOne({
      where: { id: job.data.deliveryId },
    });
    if (!delivery) {
      this.logger.warn(`Delivery not found: ${job.data.deliveryId}`);
      return;
    }

    if (delivery.status === NSWebhook.EDeliveryStatus.SUCCESS) {
      return;
    }

    const endpoint = await this.endpointRepo.findOne({
      where: { id: delivery.webhookEndpointId },
    });
    if (!endpoint || !endpoint.isActive) {
      delivery.status = NSWebhook.EDeliveryStatus.FAILED;
      delivery.responseBody = "Endpoint missing or inactive";
      delivery.attemptCount += 1;
      await this.deliveryRepo.save(delivery);
      return;
    }

    const envelope = delivery.payload;
    const body = JSON.stringify(envelope);
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      "X-Wms-Event": delivery.event,
      "X-Wms-Delivery": delivery.id!,
    };
    if (endpoint.secret) {
      const sig = createHmac("sha256", endpoint.secret)
        .update(body)
        .digest("hex");
      headers["X-Wms-Signature"] = `sha256=${sig}`;
    }

    delivery.attemptCount += 1;

    try {
      const response = await axios.post(endpoint.url, envelope, {
        headers,
        timeout: 10_000,
        validateStatus: () => true,
      });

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
        await this.deliveryRepo.save(delivery);
        return;
      }

      delivery.status = NSWebhook.EDeliveryStatus.FAILED;
      await this.deliveryRepo.save(delivery);
      throw new Error(`Webhook HTTP ${response.status}`);
    } catch (error) {
      if (delivery.status !== NSWebhook.EDeliveryStatus.SUCCESS) {
        delivery.status = NSWebhook.EDeliveryStatus.FAILED;
        if (!delivery.responseBody) {
          delivery.responseBody = truncate(
            error instanceof Error ? error.message : String(error),
            2000,
          );
        }
        await this.deliveryRepo.save(delivery);
      }
      const maxAttempts =
        typeof job.opts?.attempts === "number" ? job.opts.attempts : 5;
      if (delivery.attemptCount >= maxAttempts) {
        this.logger.error(
          `Webhook DLQ deliveryId=${delivery.id} endpoint=${delivery.webhookEndpointId} event=${delivery.event} ref=${delivery.referenceId} attempts=${delivery.attemptCount}`,
        );
      }
      throw error;
    }
  }
}

function truncate(value: string, max: number): string {
  if (!value) return value;
  return value.length > max ? `${value.slice(0, max)}…` : value;
}

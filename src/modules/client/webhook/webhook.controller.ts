import { Body, Param, Query, UseGuards } from "@nestjs/common";
import { ApiBearerAuth } from "@nestjs/swagger";
import { DefController, DefGet, DefPost, DefPut } from "ape-nestjs-typeorm3-kit";
import { PERMISSION_CODES } from "~/common/enums/permission.config";
import { PermissionGuard, RequirePermissions } from "../@guards";
import {
  CreateWebhookEndpointDto,
  ListWebhookDeliveryDto,
  ListWebhookEndpointDto,
  UpdateWebhookEndpointDto,
} from "./dto";
import { WebhookService } from "./webhook.service";

@ApiBearerAuth("bearer")
@UseGuards(PermissionGuard)
@DefController("webhook")
export class WebhookController {
  constructor(private readonly webhookService: WebhookService) {}

  @DefGet()
  @RequirePermissions([PERMISSION_CODES.WEBHOOK.VIEW])
  list(@Query() params: ListWebhookEndpointDto) {
    return this.webhookService.listEndpoints(params);
  }

  @DefPost()
  @RequirePermissions([PERMISSION_CODES.WEBHOOK.MANAGE])
  create(@Body() dto: CreateWebhookEndpointDto) {
    return this.webhookService.createEndpoint(dto);
  }

  @DefPut(":id")
  @RequirePermissions([PERMISSION_CODES.WEBHOOK.MANAGE])
  update(@Param("id") id: string, @Body() dto: UpdateWebhookEndpointDto) {
    return this.webhookService.updateEndpoint(id, dto);
  }

  @DefGet("deliveries")
  @RequirePermissions([PERMISSION_CODES.WEBHOOK.VIEW])
  listDeliveries(@Query() params: ListWebhookDeliveryDto) {
    return this.webhookService.listDeliveries(params);
  }
}

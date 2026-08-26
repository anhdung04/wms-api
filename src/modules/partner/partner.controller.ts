import { Body, Controller, Get, Param, Post, Query, UseGuards, UseInterceptors } from "@nestjs/common";
import { ApiHeader, ApiSecurity, ApiTags } from "@nestjs/swagger";
import { NSApiKey } from "~/common/enums";
import {
  ApiKeyGuard,
  RequireScopes,
} from "../@guards/api-key-auth";
import {
  PartnerCreateInboundDto,
  PartnerCreateOutboundDto,
  PartnerInventoryQueryDto,
} from "./dto";
import { PartnerService } from "./partner.service";
import { PartnerApiAuditInterceptor } from "./partner-api-audit.interceptor";

@ApiTags("Partner API v1")
@ApiSecurity("api-key")
@ApiHeader({ name: "X-Api-Key", required: true })
@UseGuards(ApiKeyGuard)
@UseInterceptors(PartnerApiAuditInterceptor)
@Controller("v1")
export class PartnerController {
  constructor(private readonly partnerService: PartnerService) {}

  @Get("context")
  getContext() {
    return this.partnerService.getContext();
  }

  @Post("inbound")
  @RequireScopes(NSApiKey.EScope.INBOUND_WRITE)
  createInbound(@Body() dto: PartnerCreateInboundDto) {
    return this.partnerService.createInbound(dto);
  }

  @Get("inbound/:id")
  @RequireScopes(NSApiKey.EScope.INBOUND_READ)
  getInbound(@Param("id") id: string) {
    return this.partnerService.getInbound(id);
  }

  @Post("outbound")
  @RequireScopes(NSApiKey.EScope.OUTBOUND_WRITE)
  createOutbound(@Body() dto: PartnerCreateOutboundDto) {
    return this.partnerService.createOutbound(dto);
  }

  @Get("outbound/:id")
  @RequireScopes(NSApiKey.EScope.OUTBOUND_READ)
  getOutbound(@Param("id") id: string) {
    return this.partnerService.getOutbound(id);
  }

  @Get("inventory")
  @RequireScopes(NSApiKey.EScope.INVENTORY_READ)
  listInventory(@Query() params: PartnerInventoryQueryDto) {
    return this.partnerService.listInventory(params);
  }
}

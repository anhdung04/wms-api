import { Body, Param, Query, UseGuards } from "@nestjs/common";
import { ApiBearerAuth } from "@nestjs/swagger";
import { DefController, DefGet, DefPatch, DefPost } from "ape-nestjs-typeorm3-kit";
import { PERMISSION_CODES } from "~/common/enums/permission.config";
import { PermissionGuard, RequirePermissions } from "../@guards";
import {
  ConfirmPutawayDto,
  CreateInboundDto,
  ListInboundDto,
  QcInboundDto,
  ReceiveInboundLineDto,
  SuggestPutawayDto,
  UpdateInboundDto,
} from "./dto";
import { InboundService } from "./inbound.service";

@ApiBearerAuth("bearer")
@UseGuards(PermissionGuard)
@DefController("inbound")
export class InboundController {
  constructor(private readonly inboundService: InboundService) {}

  @DefGet()
  @RequirePermissions([PERMISSION_CODES.INBOUND.VIEW])
  list(@Query() params: ListInboundDto) {
    return this.inboundService.list(params);
  }

  @DefPost()
  @RequirePermissions([PERMISSION_CODES.INBOUND.CREATE])
  create(@Body() dto: CreateInboundDto) {
    return this.inboundService.create(dto);
  }

  @DefPatch(":id")
  @RequirePermissions([PERMISSION_CODES.INBOUND.CREATE])
  update(@Param("id") id: string, @Body() dto: UpdateInboundDto) {
    return this.inboundService.update(id, dto);
  }

  @DefPost(":id/start-receiving")
  @RequirePermissions([PERMISSION_CODES.INBOUND.RECEIVE])
  startReceiving(@Param("id") id: string) {
    return this.inboundService.startReceiving(id);
  }

  @DefPost(":id/receive-line")
  @RequirePermissions([PERMISSION_CODES.INBOUND.RECEIVE])
  receiveLine(@Param("id") id: string, @Body() dto: ReceiveInboundLineDto) {
    return this.inboundService.receiveLine(id, dto);
  }

  @DefPost(":id/qc")
  @RequirePermissions([PERMISSION_CODES.INBOUND.QC])
  qc(@Param("id") id: string, @Body() dto: QcInboundDto) {
    return this.inboundService.qc(id, dto);
  }

  @DefGet(":id/putaway/suggest")
  @RequirePermissions([PERMISSION_CODES.INBOUND.PUTAWAY])
  suggestPutaway(@Param("id") id: string, @Query() query: SuggestPutawayDto) {
    return this.inboundService.suggestPutaway(id, query.lpnId);
  }

  @DefPost(":id/putaway")
  @RequirePermissions([PERMISSION_CODES.INBOUND.PUTAWAY])
  confirmPutaway(@Param("id") id: string, @Body() dto: ConfirmPutawayDto) {
    return this.inboundService.confirmPutaway(id, dto);
  }

  @DefPost(":id/complete")
  @RequirePermissions([PERMISSION_CODES.INBOUND.PUTAWAY])
  complete(@Param("id") id: string) {
    return this.inboundService.complete(id);
  }

  @DefPost(":id/cancel")
  @RequirePermissions([PERMISSION_CODES.INBOUND.CANCEL])
  cancel(@Param("id") id: string) {
    return this.inboundService.cancel(id);
  }

  @DefGet(":id")
  @RequirePermissions([PERMISSION_CODES.INBOUND.VIEW])
  detail(@Param("id") id: string) {
    return this.inboundService.detail(id);
  }
}

import { Body, Param, UseGuards } from "@nestjs/common";
import { ApiBearerAuth } from "@nestjs/swagger";
import { DefController, DefGet, DefPost } from "ape-nestjs-typeorm3-kit";
import { PERMISSION_CODES } from "~/common/enums/permission.config";
import { PermissionGuard, RequirePermissions } from "../@guards";
import {
  AddHandoverDetailDto,
  CreateHandoverSessionDto,
  ScanHandoverContainerDto,
  RejectHandoverContainerDto,
} from "./dto";
import { HandoverService } from "./handover.service";

@ApiBearerAuth("bearer")
@UseGuards(PermissionGuard)
@DefController("handover")
export class HandoverController {
  constructor(private readonly handoverService: HandoverService) {}

  @DefPost("sessions")
  @RequirePermissions([PERMISSION_CODES.OUTBOUND.HANDOVER])
  createSession(@Body() dto: CreateHandoverSessionDto) {
    return this.handoverService.createSession(dto);
  }

  @DefPost("sessions/:id/details")
  @RequirePermissions([PERMISSION_CODES.OUTBOUND.HANDOVER])
  addDetail(@Param("id") id: string, @Body() dto: AddHandoverDetailDto) {
    return this.handoverService.addDetail(id, dto);
  }

  @DefPost("sessions/:id/scan")
  @RequirePermissions([PERMISSION_CODES.OUTBOUND.HANDOVER])
  scanContainer(
    @Param("id") id: string,
    @Body() dto: ScanHandoverContainerDto,
  ) {
    return this.handoverService.scanContainer(id, dto);
  }

  @DefPost("sessions/:id/complete")
  @RequirePermissions([PERMISSION_CODES.OUTBOUND.HANDOVER])
  complete(@Param("id") id: string) {
    return this.handoverService.complete(id);
  }

  @DefPost("sessions/:id/reject")
  @RequirePermissions([PERMISSION_CODES.OUTBOUND.HANDOVER])
  rejectContainer(
    @Param("id") id: string,
    @Body() dto: RejectHandoverContainerDto,
  ) {
    return this.handoverService.rejectContainer(id, dto);
  }

  @DefGet("sessions/:id")
  @RequirePermissions([PERMISSION_CODES.OUTBOUND.HANDOVER])
  detail(@Param("id") id: string) {
    return this.handoverService.detail(id);
  }
}

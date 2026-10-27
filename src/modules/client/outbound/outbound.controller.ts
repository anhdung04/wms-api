import { Body, Param, Query, UseGuards } from "@nestjs/common";
import { ApiBearerAuth } from "@nestjs/swagger";
import { DefController, DefGet, DefPost } from "ape-nestjs-typeorm3-kit";
import { PERMISSION_CODES } from "~/common/enums/permission.config";
import { PermissionGuard, RequirePermissions } from "../@guards";
import {
  AllocateOutboundDto,
  ConfirmPickDto,
  CreateOutboundDto,
  ListOutboundDto,
  PackOutboundDto,
  ShipOutboundDto,
  ReverseShipContainerDto,
} from "./dto";
import { OutboundService } from "./outbound.service";

@ApiBearerAuth("bearer")
@UseGuards(PermissionGuard)
@DefController("outbound")
export class OutboundController {
  constructor(private readonly outboundService: OutboundService) {}

  @DefGet()
  @RequirePermissions([PERMISSION_CODES.OUTBOUND.VIEW])
  list(@Query() params: ListOutboundDto) {
    return this.outboundService.list(params);
  }

  @DefPost()
  @RequirePermissions([PERMISSION_CODES.OUTBOUND.CREATE])
  create(@Body() dto: CreateOutboundDto) {
    return this.outboundService.create(dto);
  }

  @DefPost(":id/allocate")
  @RequirePermissions([PERMISSION_CODES.OUTBOUND.ALLOCATE])
  allocate(@Param("id") id: string, @Body() dto: AllocateOutboundDto) {
    return this.outboundService.allocate(id, dto ?? {});
  }

  @DefPost(":id/deallocate")
  @RequirePermissions([PERMISSION_CODES.OUTBOUND.ALLOCATE])
  deallocate(@Param("id") id: string) {
    return this.outboundService.deallocate(id);
  }

  @DefPost(":id/pick")
  @RequirePermissions([PERMISSION_CODES.OUTBOUND.PICK])
  pick(@Param("id") id: string, @Body() dto: ConfirmPickDto) {
    return this.outboundService.pick(id, dto ?? {});
  }

  @DefPost(":id/pack")
  @RequirePermissions([PERMISSION_CODES.OUTBOUND.PACK])
  pack(@Param("id") id: string, @Body() dto: PackOutboundDto) {
    return this.outboundService.pack(id, dto ?? {});
  }

  @DefPost(":id/ship")
  @RequirePermissions([PERMISSION_CODES.OUTBOUND.SHIP])
  ship(@Param("id") id: string, @Body() dto: ShipOutboundDto) {
    return this.outboundService.ship(id, dto ?? {});
  }

  @DefPost("containers/:containerId/reverse-ship")
  @RequirePermissions([PERMISSION_CODES.OUTBOUND.REVERSE])
  reverseShipContainer(
    @Param("containerId") containerId: string,
    @Body() dto: ReverseShipContainerDto,
  ) {
    return this.outboundService.reverseShipContainer(containerId, dto ?? {});
  }

  @DefPost(":id/cancel")
  @RequirePermissions([PERMISSION_CODES.OUTBOUND.CANCEL])
  cancel(@Param("id") id: string) {
    return this.outboundService.cancel(id);
  }

  @DefGet(":id/allocations")
  @RequirePermissions([PERMISSION_CODES.OUTBOUND.VIEW])
  allocations(@Param("id") id: string) {
    return this.outboundService.getAllocations(id);
  }

  @DefGet(":id")
  @RequirePermissions([PERMISSION_CODES.OUTBOUND.VIEW])
  detail(@Param("id") id: string) {
    return this.outboundService.detail(id);
  }
}

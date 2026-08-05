import { Body, Param, Query, UseGuards } from "@nestjs/common";
import { ApiBearerAuth } from "@nestjs/swagger";
import {
  DefController,
  DefGet,
  DefPatch,
  DefPost,
} from "ape-nestjs-typeorm3-kit";
import { PERMISSION_CODES } from "~/common/enums/permission.config";
import { PermissionGuard, RequirePermissions } from "../@guards";
import { CreateZoneDto, ListZoneDto, UpdateZoneDto } from "./dto";
import { ZoneService } from "./zone.service";

@ApiBearerAuth("bearer")
@UseGuards(PermissionGuard)
@DefController("zones")
export class ZoneController {
  constructor(private readonly zoneService: ZoneService) {}

  @DefGet()
  @RequirePermissions([PERMISSION_CODES.SETTING_WAREHOUSE.VIEW])
  list(@Query() params: ListZoneDto) {
    return this.zoneService.list(params);
  }

  @DefGet(":id")
  @RequirePermissions([PERMISSION_CODES.SETTING_WAREHOUSE.VIEW])
  detail(@Param("id") id: string) {
    return this.zoneService.detail(id);
  }

  @DefPost()
  @RequirePermissions([PERMISSION_CODES.SETTING_WAREHOUSE.CREATE])
  create(@Body() data: CreateZoneDto) {
    return this.zoneService.create(data);
  }

  @DefPatch(":id")
  @RequirePermissions([PERMISSION_CODES.SETTING_WAREHOUSE.UPDATE])
  update(@Param("id") id: string, @Body() data: UpdateZoneDto) {
    return this.zoneService.update(id, data);
  }

  @DefPost("active/:id")
  @RequirePermissions([PERMISSION_CODES.SETTING_WAREHOUSE.UPDATE])
  active(@Param("id") id: string) {
    return this.zoneService.active(id);
  }

  @DefPost("inactive/:id")
  @RequirePermissions([PERMISSION_CODES.SETTING_WAREHOUSE.UPDATE])
  inActive(@Param("id") id: string) {
    return this.zoneService.inActive(id);
  }
}

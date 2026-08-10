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
import { CreateLocationDto, ListLocationDto, UpdateLocationDto } from "./dto";
import { LocationService } from "./location.service";

@ApiBearerAuth("bearer")
@UseGuards(PermissionGuard)
@DefController("locations")
export class LocationController {
  constructor(private readonly locationService: LocationService) {}

  @DefGet()
  @RequirePermissions([PERMISSION_CODES.SETTING_WAREHOUSE.VIEW])
  list(@Query() params: ListLocationDto) {
    return this.locationService.list(params);
  }

  @DefGet(":id")
  @RequirePermissions([PERMISSION_CODES.SETTING_WAREHOUSE.VIEW])
  detail(@Param("id") id: string) {
    return this.locationService.detail(id);
  }

  @DefPost()
  @RequirePermissions([PERMISSION_CODES.SETTING_WAREHOUSE.CREATE])
  create(@Body() data: CreateLocationDto) {
    return this.locationService.create(data);
  }

  @DefPatch(":id")
  @RequirePermissions([PERMISSION_CODES.SETTING_WAREHOUSE.UPDATE])
  update(@Param("id") id: string, @Body() data: UpdateLocationDto) {
    return this.locationService.update(id, data);
  }

  @DefPost("active/:id")
  @RequirePermissions([PERMISSION_CODES.SETTING_WAREHOUSE.UPDATE])
  active(@Param("id") id: string) {
    return this.locationService.active(id);
  }

  @DefPost("inactive/:id")
  @RequirePermissions([PERMISSION_CODES.SETTING_WAREHOUSE.UPDATE])
  inActive(@Param("id") id: string) {
    return this.locationService.inActive(id);
  }
}

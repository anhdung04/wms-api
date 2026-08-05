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
import { CreateAisleDto, ListAisleDto, UpdateAisleDto } from "./dto";
import { AisleService } from "./aisle.service";

@ApiBearerAuth("bearer")
@UseGuards(PermissionGuard)
@DefController("aisles")
export class AisleController {
  constructor(private readonly aisleService: AisleService) {}

  @DefGet()
  @RequirePermissions([PERMISSION_CODES.SETTING_WAREHOUSE.VIEW])
  list(@Query() params: ListAisleDto) {
    return this.aisleService.list(params);
  }

  @DefGet(":id")
  @RequirePermissions([PERMISSION_CODES.SETTING_WAREHOUSE.VIEW])
  detail(@Param("id") id: string) {
    return this.aisleService.detail(id);
  }

  @DefPost()
  @RequirePermissions([PERMISSION_CODES.SETTING_WAREHOUSE.CREATE])
  create(@Body() data: CreateAisleDto) {
    return this.aisleService.create(data);
  }

  @DefPatch(":id")
  @RequirePermissions([PERMISSION_CODES.SETTING_WAREHOUSE.UPDATE])
  update(@Param("id") id: string, @Body() data: UpdateAisleDto) {
    return this.aisleService.update(id, data);
  }

  @DefPost("active/:id")
  @RequirePermissions([PERMISSION_CODES.SETTING_WAREHOUSE.UPDATE])
  active(@Param("id") id: string) {
    return this.aisleService.active(id);
  }

  @DefPost("inactive/:id")
  @RequirePermissions([PERMISSION_CODES.SETTING_WAREHOUSE.UPDATE])
  inActive(@Param("id") id: string) {
    return this.aisleService.inActive(id);
  }
}

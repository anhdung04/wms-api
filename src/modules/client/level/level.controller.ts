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
import { CreateLevelDto, ListLevelDto, UpdateLevelDto } from "./dto";
import { LevelService } from "./level.service";

@ApiBearerAuth("bearer")
@UseGuards(PermissionGuard)
@DefController("levels")
export class LevelController {
  constructor(private readonly levelService: LevelService) {}

  @DefGet()
  @RequirePermissions([PERMISSION_CODES.SETTING_WAREHOUSE.VIEW])
  list(@Query() params: ListLevelDto) {
    return this.levelService.list(params);
  }

  @DefGet(":id")
  @RequirePermissions([PERMISSION_CODES.SETTING_WAREHOUSE.VIEW])
  detail(@Param("id") id: string) {
    return this.levelService.detail(id);
  }

  @DefPost()
  @RequirePermissions([PERMISSION_CODES.SETTING_WAREHOUSE.CREATE])
  create(@Body() data: CreateLevelDto) {
    return this.levelService.create(data);
  }

  @DefPatch(":id")
  @RequirePermissions([PERMISSION_CODES.SETTING_WAREHOUSE.UPDATE])
  update(@Param("id") id: string, @Body() data: UpdateLevelDto) {
    return this.levelService.update(id, data);
  }

  @DefPost("active/:id")
  @RequirePermissions([PERMISSION_CODES.SETTING_WAREHOUSE.UPDATE])
  active(@Param("id") id: string) {
    return this.levelService.active(id);
  }

  @DefPost("inactive/:id")
  @RequirePermissions([PERMISSION_CODES.SETTING_WAREHOUSE.UPDATE])
  inActive(@Param("id") id: string) {
    return this.levelService.inActive(id);
  }
}

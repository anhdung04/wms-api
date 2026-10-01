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
import { CreateUomDto, ListUomDto, UpdateUomDto } from "./dto";
import { UomService } from "./uom.service";

@ApiBearerAuth("bearer")
@UseGuards(PermissionGuard)
@DefController("uoms")
export class UomController {
  constructor(private readonly service: UomService) {}

  @DefGet()
  @RequirePermissions([PERMISSION_CODES.SETTING_UOM.VIEW])
  list(@Query() params: ListUomDto) {
    return this.service.list(params);
  }

  @DefGet(":id")
  @RequirePermissions([PERMISSION_CODES.SETTING_UOM.VIEW])
  detail(@Param("id") id: string) {
    return this.service.detail(id);
  }

  @DefPost()
  @RequirePermissions([PERMISSION_CODES.SETTING_UOM.CREATE])
  create(@Body() data: CreateUomDto) {
    return this.service.create(data);
  }

  @DefPatch(":id")
  @RequirePermissions([PERMISSION_CODES.SETTING_UOM.UPDATE])
  update(@Param("id") id: string, @Body() data: UpdateUomDto) {
    return this.service.update(id, data);
  }

  @DefPost("active/:id")
  @RequirePermissions([PERMISSION_CODES.SETTING_UOM.UPDATE])
  active(@Param("id") id: string) {
    return this.service.active(id);
  }

  @DefPost("inactive/:id")
  @RequirePermissions([PERMISSION_CODES.SETTING_UOM.UPDATE])
  inActive(@Param("id") id: string) {
    return this.service.inActive(id);
  }
}

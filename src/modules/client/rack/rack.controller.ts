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
import { CreateRackDto, ListRackDto, UpdateRackDto } from "./dto";
import { RackService } from "./rack.service";

@ApiBearerAuth("bearer")
@UseGuards(PermissionGuard)
@DefController("racks")
export class RackController {
  constructor(private readonly rackService: RackService) {}

  @DefGet()
  @RequirePermissions([PERMISSION_CODES.SETTING_WAREHOUSE.VIEW])
  list(@Query() params: ListRackDto) {
    return this.rackService.list(params);
  }

  @DefGet(":id")
  @RequirePermissions([PERMISSION_CODES.SETTING_WAREHOUSE.VIEW])
  detail(@Param("id") id: string) {
    return this.rackService.detail(id);
  }

  @DefPost()
  @RequirePermissions([PERMISSION_CODES.SETTING_WAREHOUSE.CREATE])
  create(@Body() data: CreateRackDto) {
    return this.rackService.create(data);
  }

  @DefPatch(":id")
  @RequirePermissions([PERMISSION_CODES.SETTING_WAREHOUSE.UPDATE])
  update(@Param("id") id: string, @Body() data: UpdateRackDto) {
    return this.rackService.update(id, data);
  }

  @DefPost("active/:id")
  @RequirePermissions([PERMISSION_CODES.SETTING_WAREHOUSE.UPDATE])
  active(@Param("id") id: string) {
    return this.rackService.active(id);
  }

  @DefPost("inactive/:id")
  @RequirePermissions([PERMISSION_CODES.SETTING_WAREHOUSE.UPDATE])
  inActive(@Param("id") id: string) {
    return this.rackService.inActive(id);
  }
}

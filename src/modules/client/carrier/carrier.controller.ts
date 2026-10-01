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
import { CreateCarrierDto, ListCarrierDto, UpdateCarrierDto } from "./dto";
import { CarrierService } from "./carrier.service";

@ApiBearerAuth("bearer")
@UseGuards(PermissionGuard)
@DefController("carriers")
export class CarrierController {
  constructor(private readonly service: CarrierService) {}

  @DefGet()
  @RequirePermissions([PERMISSION_CODES.SETTING_CARRIER.VIEW])
  list(@Query() params: ListCarrierDto) {
    return this.service.list(params);
  }

  @DefGet(":id")
  @RequirePermissions([PERMISSION_CODES.SETTING_CARRIER.VIEW])
  detail(@Param("id") id: string) {
    return this.service.detail(id);
  }

  @DefPost()
  @RequirePermissions([PERMISSION_CODES.SETTING_CARRIER.CREATE])
  create(@Body() data: CreateCarrierDto) {
    return this.service.create(data);
  }

  @DefPatch(":id")
  @RequirePermissions([PERMISSION_CODES.SETTING_CARRIER.UPDATE])
  update(@Param("id") id: string, @Body() data: UpdateCarrierDto) {
    return this.service.update(id, data);
  }

  @DefPost("active/:id")
  @RequirePermissions([PERMISSION_CODES.SETTING_CARRIER.UPDATE])
  active(@Param("id") id: string) {
    return this.service.active(id);
  }

  @DefPost("inactive/:id")
  @RequirePermissions([PERMISSION_CODES.SETTING_CARRIER.UPDATE])
  inActive(@Param("id") id: string) {
    return this.service.inActive(id);
  }
}

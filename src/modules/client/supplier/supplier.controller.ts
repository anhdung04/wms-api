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
import { CreateSupplierDto, ListSupplierDto, UpdateSupplierDto } from "./dto";
import { SupplierService } from "./supplier.service";

@ApiBearerAuth("bearer")
@UseGuards(PermissionGuard)
@DefController("suppliers")
export class SupplierController {
  constructor(private readonly service: SupplierService) {}

  @DefGet()
  @RequirePermissions([PERMISSION_CODES.SETTING_SUPPLIER.VIEW])
  list(@Query() params: ListSupplierDto) {
    return this.service.list(params);
  }

  @DefGet(":id")
  @RequirePermissions([PERMISSION_CODES.SETTING_SUPPLIER.VIEW])
  detail(@Param("id") id: string) {
    return this.service.detail(id);
  }

  @DefPost()
  @RequirePermissions([PERMISSION_CODES.SETTING_SUPPLIER.CREATE])
  create(@Body() data: CreateSupplierDto) {
    return this.service.create(data);
  }

  @DefPatch(":id")
  @RequirePermissions([PERMISSION_CODES.SETTING_SUPPLIER.UPDATE])
  update(@Param("id") id: string, @Body() data: UpdateSupplierDto) {
    return this.service.update(id, data);
  }

  @DefPost("active/:id")
  @RequirePermissions([PERMISSION_CODES.SETTING_SUPPLIER.UPDATE])
  active(@Param("id") id: string) {
    return this.service.active(id);
  }

  @DefPost("inactive/:id")
  @RequirePermissions([PERMISSION_CODES.SETTING_SUPPLIER.UPDATE])
  inActive(@Param("id") id: string) {
    return this.service.inActive(id);
  }
}

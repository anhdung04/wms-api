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
import {
  AssignWarehouseMemberDto,
  CreateWarehouseDto,
  ListWarehouseDto,
  UpdateWarehouseDto,
} from "./dto";
import { WarehouseService } from "./warehouse.service";

@ApiBearerAuth("bearer")
@UseGuards(PermissionGuard)
@DefController("warehouses")
export class WarehouseController {
  constructor(private readonly warehouseService: WarehouseService) {}

  @DefGet()
  @RequirePermissions([PERMISSION_CODES.SETTING_WAREHOUSE.VIEW])
  async list(@Query() params: ListWarehouseDto) {
    return this.warehouseService.list(params);
  }

  @DefPost()
  @RequirePermissions([PERMISSION_CODES.SETTING_WAREHOUSE.CREATE])
  async create(@Body() data: CreateWarehouseDto) {
    return this.warehouseService.create(data);
  }

  // Static path segments before `:id` routes
  @DefPost("active/:id")
  @RequirePermissions([PERMISSION_CODES.SETTING_WAREHOUSE.UPDATE])
  async active(@Param("id") id: string) {
    return this.warehouseService.active(id);
  }

  @DefPost("inactive/:id")
  @RequirePermissions([PERMISSION_CODES.SETTING_WAREHOUSE.UPDATE])
  async inActive(@Param("id") id: string) {
    return this.warehouseService.inActive(id);
  }

  @DefPost(":id/members")
  @RequirePermissions([PERMISSION_CODES.SETTING_WAREHOUSE.UPDATE])
  async assignMember(
    @Param("id") id: string,
    @Body() dto: AssignWarehouseMemberDto,
  ) {
    return this.warehouseService.assignMember(id, dto);
  }

  @DefGet(":id")
  @RequirePermissions([PERMISSION_CODES.SETTING_WAREHOUSE.VIEW])
  async detail(@Param("id") id: string) {
    return this.warehouseService.detail(id);
  }

  @DefPatch(":id")
  @RequirePermissions([PERMISSION_CODES.SETTING_WAREHOUSE.UPDATE])
  async update(@Param("id") id: string, @Body() data: UpdateWarehouseDto) {
    return this.warehouseService.update(id, data);
  }
}

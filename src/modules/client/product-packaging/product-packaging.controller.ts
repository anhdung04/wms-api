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
  CreateProductPackagingDto,
  ListProductPackagingDto,
  UpdateProductPackagingDto,
} from "./dto";
import { ProductPackagingService } from "./product-packaging.service";

@ApiBearerAuth("bearer")
@UseGuards(PermissionGuard)
@DefController("product-packaging")
export class ProductPackagingController {
  constructor(private readonly packagingService: ProductPackagingService) {}

  @DefGet()
  @RequirePermissions([PERMISSION_CODES.SETTING_PRODUCT_PACKAGING.VIEW])
  list(@Query() params: ListProductPackagingDto) {
    return this.packagingService.list(params);
  }

  @DefPost("active/:id")
  @RequirePermissions([PERMISSION_CODES.SETTING_PRODUCT_PACKAGING.UPDATE])
  active(@Param("id") id: string) {
    return this.packagingService.active(id);
  }

  @DefPost("inactive/:id")
  @RequirePermissions([PERMISSION_CODES.SETTING_PRODUCT_PACKAGING.UPDATE])
  inActive(@Param("id") id: string) {
    return this.packagingService.inActive(id);
  }

  @DefGet(":id")
  @RequirePermissions([PERMISSION_CODES.SETTING_PRODUCT_PACKAGING.VIEW])
  detail(@Param("id") id: string) {
    return this.packagingService.detail(id);
  }

  @DefPost()
  @RequirePermissions([PERMISSION_CODES.SETTING_PRODUCT_PACKAGING.CREATE])
  create(@Body() data: CreateProductPackagingDto) {
    return this.packagingService.create(data);
  }

  @DefPatch(":id")
  @RequirePermissions([PERMISSION_CODES.SETTING_PRODUCT_PACKAGING.UPDATE])
  update(@Param("id") id: string, @Body() data: UpdateProductPackagingDto) {
    return this.packagingService.update(id, data);
  }
}

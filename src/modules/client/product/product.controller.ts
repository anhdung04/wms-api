import { Body, Param, Query, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation } from "@nestjs/swagger";
import {
  DefController,
  DefGet,
  DefPatch,
  DefPost,
} from "ape-nestjs-typeorm3-kit";
import { PERMISSION_CODES } from "~/common/enums/permission.config";
import { PermissionGuard, RequirePermissions } from "../@guards";
import { CreateProductDto, ListProductDto, UpdateProductDto } from "./dto";
import { ProductService } from "./product.service";

@ApiBearerAuth("bearer")
@UseGuards(PermissionGuard)
@DefController("products")
export class ProductController {
  constructor(private readonly productService: ProductService) {}

  @DefGet()
  @RequirePermissions([PERMISSION_CODES.SETTING_PRODUCT.VIEW])
  list(@Query() params: ListProductDto) {
    return this.productService.list(params);
  }

  @DefPost("export-excel")
  @RequirePermissions([PERMISSION_CODES.SETTING_PRODUCT.VIEW])
  @ApiOperation({ summary: "Xuất danh sách sản phẩm ra file Excel" })
  exportExcel(@Body() data: ListProductDto) {
    return this.productService.exportExcel(data);
  }

  @DefPost("active/:id")
  @RequirePermissions([PERMISSION_CODES.SETTING_PRODUCT.UPDATE])
  active(@Param("id") id: string) {
    return this.productService.active(id);
  }

  @DefPost("inactive/:id")
  @RequirePermissions([PERMISSION_CODES.SETTING_PRODUCT.UPDATE])
  inActive(@Param("id") id: string) {
    return this.productService.inActive(id);
  }

  @DefGet(":id")
  @RequirePermissions([PERMISSION_CODES.SETTING_PRODUCT.VIEW])
  detail(@Param("id") id: string) {
    return this.productService.detail(id);
  }

  @DefPost()
  @RequirePermissions([PERMISSION_CODES.SETTING_PRODUCT.CREATE])
  create(@Body() data: CreateProductDto) {
    return this.productService.create(data);
  }

  @DefPatch(":id")
  @RequirePermissions([PERMISSION_CODES.SETTING_PRODUCT.UPDATE])
  update(@Param("id") id: string, @Body() data: UpdateProductDto) {
    return this.productService.update(id, data);
  }
}

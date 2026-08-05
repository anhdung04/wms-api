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
import { CreateCategoryDto, ListCategoryDto, UpdateCategoryDto } from "./dto";
import { CategoryService } from "./category.service";

@ApiBearerAuth("bearer")
@UseGuards(PermissionGuard)
@DefController("categories")
export class CategoryController {
  constructor(private readonly service: CategoryService) {}

  @DefGet()
  @RequirePermissions([PERMISSION_CODES.SETTING_CATEGORY.VIEW])
  list(@Query() params: ListCategoryDto) {
    return this.service.list(params);
  }

  @DefGet(":id")
  @RequirePermissions([PERMISSION_CODES.SETTING_CATEGORY.VIEW])
  detail(@Param("id") id: string) {
    return this.service.detail(id);
  }

  @DefPost()
  @RequirePermissions([PERMISSION_CODES.SETTING_CATEGORY.CREATE])
  create(@Body() data: CreateCategoryDto) {
    return this.service.create(data);
  }

  @DefPatch(":id")
  @RequirePermissions([PERMISSION_CODES.SETTING_CATEGORY.UPDATE])
  update(@Param("id") id: string, @Body() data: UpdateCategoryDto) {
    return this.service.update(id, data);
  }

  @DefPost("active/:id")
  @RequirePermissions([PERMISSION_CODES.SETTING_CATEGORY.UPDATE])
  active(@Param("id") id: string) {
    return this.service.active(id);
  }

  @DefPost("inactive/:id")
  @RequirePermissions([PERMISSION_CODES.SETTING_CATEGORY.UPDATE])
  inActive(@Param("id") id: string) {
    return this.service.inActive(id);
  }
}

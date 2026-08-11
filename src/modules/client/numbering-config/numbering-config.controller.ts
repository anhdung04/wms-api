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
  CreateNumberingConfigDto,
  ListNumberingConfigDto,
  UpdateNumberingConfigDto,
} from "./dto";
import { NumberingConfigService } from "./numbering-config.service";

@ApiBearerAuth("bearer")
@UseGuards(PermissionGuard)
@DefController("numbering-configs")
export class NumberingConfigController {
  constructor(private readonly service: NumberingConfigService) {}

  @DefGet()
  @RequirePermissions([PERMISSION_CODES.SETTING_NUMBERING.VIEW])
  list(@Query() params: ListNumberingConfigDto) {
    return this.service.list(params);
  }

  @DefGet(":id")
  @RequirePermissions([PERMISSION_CODES.SETTING_NUMBERING.VIEW])
  detail(@Param("id") id: string) {
    return this.service.detail(id);
  }

  @DefPost()
  @RequirePermissions([PERMISSION_CODES.SETTING_NUMBERING.CREATE])
  create(@Body() data: CreateNumberingConfigDto) {
    return this.service.create(data);
  }

  @DefPatch(":id")
  @RequirePermissions([PERMISSION_CODES.SETTING_NUMBERING.UPDATE])
  update(@Param("id") id: string, @Body() data: UpdateNumberingConfigDto) {
    return this.service.update(id, data);
  }
}

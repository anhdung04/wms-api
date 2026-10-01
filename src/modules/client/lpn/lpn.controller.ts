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
import { CreateLpnDto, ListLpnDto, UpdateLpnDto } from "./dto";
import { LpnService } from "./lpn.service";

@ApiBearerAuth("bearer")
@UseGuards(PermissionGuard)
@DefController("lpns")
export class LpnController {
  constructor(private readonly lpnService: LpnService) {}

  @DefGet()
  @RequirePermissions([PERMISSION_CODES.SETTING_LPN.VIEW])
  list(@Query() params: ListLpnDto) {
    return this.lpnService.list(params);
  }

  @DefGet(":id")
  @RequirePermissions([PERMISSION_CODES.SETTING_LPN.VIEW])
  detail(@Param("id") id: string) {
    return this.lpnService.detail(id);
  }

  @DefPost()
  @RequirePermissions([PERMISSION_CODES.SETTING_LPN.CREATE])
  create(@Body() data: CreateLpnDto) {
    return this.lpnService.create(data);
  }

  @DefPatch(":id")
  @RequirePermissions([PERMISSION_CODES.SETTING_LPN.UPDATE])
  update(@Param("id") id: string, @Body() data: UpdateLpnDto) {
    return this.lpnService.update(id, data);
  }
}

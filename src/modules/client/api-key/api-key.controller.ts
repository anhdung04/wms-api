import { Body, Param, Query, UseGuards } from "@nestjs/common";
import { ApiBearerAuth } from "@nestjs/swagger";
import { DefController, DefGet, DefPost, DefPut } from "ape-nestjs-typeorm3-kit";
import { PERMISSION_CODES } from "~/common/enums/permission.config";
import { PermissionGuard, RequirePermissions } from "../@guards";
import { ApiKeyService } from "./api-key.service";
import { CreateApiKeyDto, ListApiKeyDto, UpdateApiKeyDto } from "./dto";

@ApiBearerAuth("bearer")
@UseGuards(PermissionGuard)
@DefController("api-key")
export class ApiKeyController {
  constructor(private readonly apiKeyService: ApiKeyService) {}

  @DefGet()
  @RequirePermissions([PERMISSION_CODES.API_KEY.VIEW])
  list(@Query() params: ListApiKeyDto) {
    return this.apiKeyService.list(params);
  }

  @DefPost()
  @RequirePermissions([PERMISSION_CODES.API_KEY.MANAGE])
  create(@Body() dto: CreateApiKeyDto) {
    return this.apiKeyService.create(dto);
  }

  @DefPut(":id")
  @RequirePermissions([PERMISSION_CODES.API_KEY.MANAGE])
  update(@Param("id") id: string, @Body() dto: UpdateApiKeyDto) {
    return this.apiKeyService.update(id, dto);
  }

  @DefPost(":id/revoke")
  @RequirePermissions([PERMISSION_CODES.API_KEY.MANAGE])
  revoke(@Param("id") id: string) {
    return this.apiKeyService.revoke(id);
  }
}

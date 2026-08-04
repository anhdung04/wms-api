import { Body, Param, Query, UseGuards } from "@nestjs/common";
import { ApiBearerAuth } from "@nestjs/swagger";
import {
  DefController,
  DefGet,
  DefPatch,
  DefPost,
} from "ape-nestjs-typeorm3-kit";
import { PERMISSION_CODES } from "~/common/enums/permission.config";
import {
  PermissionGuard,
  RequirePermissions,
} from "../@guards";
import { CreateRoleDto, ListRoleDto, UpdateRoleDto } from "./dto";
import { RoleService } from "./role.service";

@ApiBearerAuth("bearer")
@UseGuards(PermissionGuard)
@DefController("roles")
export class RoleController {
  constructor(private readonly roleService: RoleService) {}

  @DefGet()
  @RequirePermissions([PERMISSION_CODES.SETTING_ROLE.VIEW])
  async list(@Query() params: ListRoleDto) {
    return this.roleService.list(params);
  }

  @DefGet("list-permission")
  @RequirePermissions([PERMISSION_CODES.SETTING_ROLE.VIEW])
  async listPermission() {
    return this.roleService.listPermission();
  }

  @DefGet(":id")
  @RequirePermissions([PERMISSION_CODES.SETTING_ROLE.VIEW])
  async detail(@Param("id") id: string) {
    return this.roleService.detail(id);
  }

  @DefPost()
  @RequirePermissions([PERMISSION_CODES.SETTING_ROLE.CREATE])
  async create(@Body() data: CreateRoleDto) {
    return this.roleService.create(data);
  }

  @DefPatch(":id")
  @RequirePermissions([PERMISSION_CODES.SETTING_ROLE.UPDATE])
  async update(@Param("id") id: string, @Body() data: UpdateRoleDto) {
    return this.roleService.update(id, data);
  }

  @DefPost("active/:id")
  @RequirePermissions([PERMISSION_CODES.SETTING_ROLE.UPDATE])
  async active(@Param("id") id: string) {
    return this.roleService.active(id);
  }

  @DefPost("inactive/:id")
  @RequirePermissions([PERMISSION_CODES.SETTING_ROLE.UPDATE])
  async inActive(@Param("id") id: string) {
    return this.roleService.inActive(id);
  }
}

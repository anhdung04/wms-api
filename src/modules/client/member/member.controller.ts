import { Body, Param, Query, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation } from "@nestjs/swagger";
import { DefController, DefGet, DefPatch, DefPost } from "ape-nestjs-typeorm3-kit";
import { PERMISSION_CODES } from "~/common/enums/permission.config";
import { PermissionGuard, RequirePermissions } from "../@guards";
import { clientSessionContext } from "../client-session.context";
import { CreateMemberDto, ListMemberDto, UpdateMemberDto, UpdateUserInfoDto } from "./dto";
import { MemberService } from "./member.service";

@ApiBearerAuth("bearer")
@UseGuards(PermissionGuard)
@DefController("members")
export class MemberController {
  constructor(private readonly memberService: MemberService) {}

  @DefGet()
  @RequirePermissions([PERMISSION_CODES.SETTING_MEMBER.VIEW])
  async list(@Query() params: ListMemberDto) {
    return this.memberService.list(params);
  }

  @DefPost()
  @RequirePermissions([PERMISSION_CODES.SETTING_MEMBER.CREATE])
  async create(@Body() dto: CreateMemberDto) {
    return this.memberService.create(dto);
  }

  @DefPost("update-user-info")
  @ApiOperation({ summary: "Cập nhật thông tin và avatar người dùng hiện tại" })
  async updateUserInfo(@Body() dto: UpdateUserInfoDto) {
    return this.memberService.updateUserInfo(clientSessionContext.memberId, dto);
  }

  @DefPatch(":id")
  @RequirePermissions([PERMISSION_CODES.SETTING_MEMBER.UPDATE])
  @ApiOperation({ summary: "Cập nhật thông tin nhân viên theo ID" })
  async update(@Param("id") id: string, @Body() dto: UpdateMemberDto) {
    return this.memberService.update(id, dto);
  }
}


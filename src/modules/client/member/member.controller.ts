import { Body, Query, UseGuards } from "@nestjs/common";
import { ApiBearerAuth } from "@nestjs/swagger";
import { DefController, DefGet, DefPost } from "ape-nestjs-typeorm3-kit";
import { PERMISSION_CODES } from "~/common/enums/permission.config";
import { PermissionGuard, RequirePermissions } from "../@guards";
import { CreateMemberDto, ListMemberDto } from "./dto";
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
}

import { Body, Req, UseGuards } from "@nestjs/common";
import { DefController, DefGet, DefPost } from "ape-nestjs-typeorm3-kit";
import { ApiBearerAuth, ApiOperation } from "@nestjs/swagger";
import { ClientAuthGuard } from "../@guards";
import { MemberEntity } from "~/domains/primary";
import { LogoutReq, MemberLoginReq, RefreshTokenReq } from "./dto";
import { MemberAuthService } from "./member-auth.service";

@DefController("auth")
export class MemberAuthController {
  constructor(private readonly memberAuthService: MemberAuthService) {}

  @DefPost("login")
  @ApiOperation({ summary: "Đăng nhập bằng username/password (WMS local)" })
  async login(@Body() body: MemberLoginReq) {
    return this.memberAuthService.login(body);
  }

  /**
   * Exchange a valid refresh token for a new access token + rotated refresh token.
   * Public endpoint — refresh token is the credential.
   */
  @DefPost("refresh")
  @ApiOperation({ summary: "Refresh access token using a refresh token" })
  async refresh(@Body() body: RefreshTokenReq) {
    return this.memberAuthService.refreshAccessToken(body.refreshToken);
  }

  @DefGet("me")
  @UseGuards(ClientAuthGuard)
  @ApiBearerAuth("bearer")
  @ApiOperation({ summary: "Current member session (roles + warehouse scope)" })
  async me(@Req() req: { user: MemberEntity }) {
    return this.memberAuthService.me(req.user.id!);
  }

  @DefPost("logout")
  @UseGuards(ClientAuthGuard)
  @ApiBearerAuth("bearer")
  @ApiOperation({ summary: "Logout — revoke current refresh token" })
  async logout(
    @Req() req: { user: MemberEntity },
    @Body() body: LogoutReq,
  ) {
    return this.memberAuthService.logout(req.user.id, body.refreshToken);
  }
}

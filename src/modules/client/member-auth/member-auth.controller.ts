import { Body } from "@nestjs/common";
import { DefController, DefPost } from "ape-nestjs-typeorm3-kit";
import { ApiOperation } from "@nestjs/swagger";
import { MemberLoginReq, RefreshTokenReq } from "./dto";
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
}

import { Injectable, UnauthorizedException } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { InjectRepo } from "ape-nestjs-typeorm3-kit";
import { IsNull } from "typeorm";
import { configEnv } from "~/@config/env";
import { BusinessException } from "~/@systems/exceptions";
import { NSMember } from "~/common/enums";
import {
  MemberEntity,
  MemberRepo,
  RefreshTokenEntity,
  RefreshTokenRepo,
} from "~/domains/primary";
import securityHelper from "~/@core/helpers/security.helper";

export type MemberAuthResponse = {
  accessToken: string;
  refreshToken: string;
  tokenType: "Bearer";
  member: Omit<MemberEntity, "password">;
};

@Injectable()
export class MemberAuthService {
  constructor(
    private jwtService: JwtService,
    @InjectRepo(MemberRepo) private memberRepo: MemberRepo,
    @InjectRepo(RefreshTokenRepo)
    private refreshTokenRepo: RefreshTokenRepo,
  ) {}

  private buildAccessPayload(member: MemberEntity) {
    return {
      sub: member.id,
      tenantId: member.tenantId,
    };
  }

  private getRefreshTokenExpiresAt(rawRefreshToken: string): Date {
    const decoded = this.jwtService.decode(rawRefreshToken);
    if (
      decoded &&
      typeof decoded === "object" &&
      "exp" in decoded &&
      typeof decoded.exp === "number"
    ) {
      return new Date(decoded.exp * 1000);
    }
    throw new UnauthorizedException("Refresh token không hợp lệ");
  }

  private async generateRefreshToken(memberId: string) {
    const { JWT_REFRESH_TOKEN_EXPIRY, JWT_REFRESH_TOKEN_SECRET } = configEnv();
    return this.jwtService.signAsync(
      { sub: memberId },
      {
        secret: JWT_REFRESH_TOKEN_SECRET,
        expiresIn: JWT_REFRESH_TOKEN_EXPIRY,
      },
    );
  }

  private async persistRefreshToken(
    member: MemberEntity,
    rawRefreshToken: string,
  ): Promise<void> {
    const tokenHash = await securityHelper.hash(rawRefreshToken);
    await this.refreshTokenRepo.save({
      memberId: member.id,
      tenantId: member.tenantId,
      tokenHash,
      expiresAt: this.getRefreshTokenExpiresAt(rawRefreshToken),
    });
  }

  private async findMatchingRefreshTokenRecord(
    rawRefreshToken: string,
    tokenRecords: RefreshTokenEntity[],
  ): Promise<RefreshTokenEntity | null> {
    for (const record of tokenRecords) {
      const isMatch = await securityHelper.compare(
        rawRefreshToken,
        record.tokenHash,
      );
      if (isMatch) return record;
    }
    return null;
  }

  clearPrivateMemberData(member: MemberEntity) {
    const { password, createdBy, updatedBy, ...rest } = member;
    return rest;
  }

  private assertMemberCanAuthenticate(member: MemberEntity): void {
    if (member.status === NSMember.EStatus.LOCKED) {
      throw new BusinessException("member_auth.login.error.locked");
    }
    if (member.status === NSMember.EStatus.INACTIVE) {
      throw new BusinessException("member_auth.login.error.inactive");
    }
  }

  private async makeAuthResponse(
    member: MemberEntity,
  ): Promise<MemberAuthResponse> {
    const memberPublic = this.clearPrivateMemberData(member);
    const rawRefreshToken = await this.generateRefreshToken(member.id);
    await this.persistRefreshToken(member, rawRefreshToken);

    const accessToken = await this.jwtService.signAsync(
      this.buildAccessPayload(member),
    );

    return {
      accessToken,
      refreshToken: rawRefreshToken,
      tokenType: "Bearer",
      member: memberPublic,
    };
  }

  /**
   * Verify a refresh token, rotate it, and issue a new short-lived access token.
   * Throws UnauthorizedException if the token is invalid, expired, or revoked.
   */
  async refreshAccessToken(
    rawRefreshToken: string,
  ): Promise<MemberAuthResponse> {
    const { JWT_REFRESH_TOKEN_SECRET } = configEnv();

    let payload: { sub?: string };
    try {
      payload = await this.jwtService.verifyAsync(rawRefreshToken, {
        secret: JWT_REFRESH_TOKEN_SECRET,
      });
    } catch {
      throw new UnauthorizedException(
        "Refresh token không hợp lệ hoặc đã hết hạn",
      );
    }

    const memberId = payload?.sub;
    if (!memberId) {
      throw new UnauthorizedException("Refresh token không hợp lệ");
    }

    const tokenRecords = await this.refreshTokenRepo.find({
      where: {
        memberId,
        revokedAt: IsNull(),
      },
      order: { createdDate: "DESC" },
      take: 20,
    });

    const matchedRecord = await this.findMatchingRefreshTokenRecord(
      rawRefreshToken,
      tokenRecords,
    );
    if (!matchedRecord) {
      throw new UnauthorizedException(
        "Refresh token đã bị thu hồi hoặc không tồn tại",
      );
    }

    if (matchedRecord.expiresAt < new Date()) {
      throw new UnauthorizedException("Refresh token đã hết hạn");
    }

    await this.refreshTokenRepo.update(matchedRecord.id, {
      revokedAt: new Date(),
    });

    const member = await this.memberRepo.findOne({ where: { id: memberId } });
    if (!member) {
      throw new UnauthorizedException("Không tìm thấy người dùng");
    }

    this.assertMemberCanAuthenticate(member);

    return this.makeAuthResponse(member);
  }

  /**
   * Đăng nhập local: username + password, scoped theo tenantId.
   * Tài khoản chỉ do admin tạo qua POST /api/client/members.
   */
  async login(dto: {
    username: string;
    password: string;
    tenantId: string;
  }): Promise<MemberAuthResponse> {
    const { username, password, tenantId } = dto;
    const member = await this.memberRepo.findOne({
      where: { username, tenantId },
    });

    if (!member || !member.password) {
      throw new UnauthorizedException("Tên đăng nhập hoặc mật khẩu không đúng");
    }

    this.assertMemberCanAuthenticate(member);

    const passwordValid = await securityHelper.compare(
      password,
      member.password,
    );
    if (!passwordValid) {
      throw new UnauthorizedException("Tên đăng nhập hoặc mật khẩu không đúng");
    }

    return this.makeAuthResponse(member);
  }
  async getMemberSessionInfo(id: string): Promise<MemberEntity> {
    const memberInDb = await this.memberRepo.findOne({
      where: { id },
    });

    if (!memberInDb) return null;
    const safeMember = this.clearPrivateMemberData(memberInDb) as MemberEntity;
    return safeMember;
  }
}

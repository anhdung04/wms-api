import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsNotEmpty, IsOptional, IsUUID, MinLength } from "class-validator";
import * as jwt from "jsonwebtoken";
import { MemberEntity } from "~/domains/primary";

export class JwtPayload implements jwt.JwtPayload {
  @ApiPropertyOptional()
  iss?: string | undefined
  @ApiPropertyOptional()
  sub?: string | undefined
  @ApiPropertyOptional()
  aud?: string | string[] | undefined
  @ApiPropertyOptional()
  exp?: number | undefined
  @ApiPropertyOptional()
  nbf?: number | undefined
  @ApiPropertyOptional()
  iat?: number | undefined
  @ApiPropertyOptional()
  jti?: string | undefined
}
export class MemberLoginReq {
  @ApiPropertyOptional({
    description: "Optional tenant scope; omit to resolve by username only",
  })
  @IsOptional()
  @IsUUID("4")
  tenantId?: string;

  @ApiProperty()
  @IsNotEmpty()
  username: string;

  @ApiProperty()
  @IsNotEmpty()
  @MinLength(6)
  password: string;
}

export class RefreshTokenReq {
  @ApiProperty()
  @IsNotEmpty()
  refreshToken: string
}

export class LogoutReq {
  @ApiProperty({ description: 'Refresh token to revoke (current session)' })
  @IsNotEmpty()
  refreshToken: string
}

export class ClientSessionDto {
  @ApiProperty()
  @IsNotEmpty()
  accessToken: string

  @ApiProperty()
  @IsNotEmpty()
  refreshToken: string

  @ApiProperty()
  @IsNotEmpty()
  member: MemberEntity
}

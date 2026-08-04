import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { IsNotEmpty, IsUUID, MinLength } from 'class-validator'
import * as jwt from 'jsonwebtoken'
import { MemberEntity } from '~/domains/primary'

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
  @ApiProperty({ description: 'Tenant ID (bắt buộc khi login client không qua domain middleware)' })
  @IsUUID('4')
  @IsNotEmpty()
  tenantId: string

  @ApiProperty()
  @IsNotEmpty()
  username: string

  @ApiProperty()
  @IsNotEmpty()
  @MinLength(6)
  password: string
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

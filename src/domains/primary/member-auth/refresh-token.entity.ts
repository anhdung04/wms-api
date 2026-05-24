import { Column, Entity, Index } from 'typeorm'
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { PrimaryBaseEntity } from '~/domains/primary/primary-base.entity'

@Entity('refresh_token')
@Index(['memberId', 'revokedAt'])
export class RefreshTokenEntity extends PrimaryBaseEntity {
  @ApiProperty({ description: 'ID of the member this token belongs to' })
  @Index()
  @Column({ type: 'uuid' })
  memberId: string

  /**
   * bcrypt hash of the raw refresh token.
   * Raw token is shown only once at issuance — never stored as plain text.
   */
  @Column({ type: 'varchar', length: 255 })
  tokenHash: string

  @ApiProperty({ description: 'Token expiry timestamp' })
  @Column({ type: 'timestamptz' })
  expiresAt: Date

  @ApiPropertyOptional({ description: 'Timestamp when the token was revoked (null = still valid)' })
  @Column({ type: 'timestamptz', nullable: true })
  revokedAt?: Date | null

  @ApiPropertyOptional({ description: 'Optional device/client info for audit purposes' })
  @Column({ type: 'varchar', length: 255, nullable: true })
  deviceInfo?: string | null
}

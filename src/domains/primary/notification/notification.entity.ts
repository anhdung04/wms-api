import { Entity, Column, Index } from 'typeorm';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';
import { PrimaryBaseEntity } from '../primary-base.entity';

@Entity('notification')
@Index(['tenantId', 'recipientUserId', 'readAt'])
export class NotificationEntity extends PrimaryBaseEntity {
  @ApiPropertyOptional()
  @Column({ type: 'uuid', nullable: true })
  ruleId?: string;

  @ApiProperty()
  @Column({ type: 'varchar', length: 255 })
  title: string;

  @ApiProperty()
  @Column({ type: 'text' })
  body: string;

  @ApiPropertyOptional()
  @Column({ type: 'varchar', length: 64, nullable: true })
  referenceType?: string;

  @ApiPropertyOptional()
  @Column({ type: 'uuid', nullable: true })
  @IsUUID(4)
  referenceId?: string;

  @ApiPropertyOptional()
  @Column({ type: 'varchar', length: 255, nullable: true })
  recipientUserId?: string;

  @ApiPropertyOptional()
  @Column({ type: 'timestamptz', nullable: true })
  readAt?: Date;

  @ApiPropertyOptional({ description: 'Channels delivered (e.g. IN_APP, EMAIL)' })
  @Column({ type: 'simple-array', nullable: true })
  channels?: string[];

  @ApiPropertyOptional()
  @Column({ type: 'timestamptz', nullable: true })
  deliveredAt?: Date;
}

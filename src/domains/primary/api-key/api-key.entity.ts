import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Column, Entity, Index } from "typeorm";
import { NSApiKey } from "~/common/enums";
import { PrimaryBaseEntity } from "~/domains/primary/primary-base.entity";

@Entity("api_keys")
export class ApiKeyEntity extends PrimaryBaseEntity {
  @ApiProperty({ example: "Partner ERP" })
  @Column({ type: "varchar", length: 100 })
  name: string;

  /** First 16 chars of raw key — used for lookup before bcrypt verify. */
  @ApiProperty()
  @Column({ type: "varchar", length: 32 })
  @Index()
  keyPrefix: string;

  @Column({ type: "varchar", length: 255 })
  keyHash: string;

  @ApiProperty({ enum: NSApiKey.EScope, isArray: true })
  @Column({ type: "simple-array" })
  scopes: NSApiKey.EScope[];

  @ApiProperty({ default: true })
  @Column({ type: "boolean", default: true })
  isActive: boolean;

  @ApiPropertyOptional()
  @Column({ type: "timestamptz", nullable: true })
  expiresAt?: Date | null;

  @ApiPropertyOptional()
  @Column({ type: "timestamptz", nullable: true })
  lastUsedAt?: Date | null;

  /** Empty = all warehouses; otherwise partner/API access is scoped. */
  @ApiPropertyOptional({ type: [String] })
  @Column({ type: "simple-array", nullable: true })
  warehouseIds?: string[] | null;
}

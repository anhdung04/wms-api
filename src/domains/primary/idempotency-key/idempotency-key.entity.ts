import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Column, Entity, Index, Unique } from "typeorm";
import { NSIdempotency } from "~/common/enums";
import { PrimaryBaseEntity } from "~/domains/primary/primary-base.entity";

@Entity("idempotency_keys")
@Unique("UQ_idempotency_keys_tenant_key_route", [
  "tenantId",
  "idempotencyKey",
  "requestMethod",
  "requestPath",
])
export class IdempotencyKeyEntity extends PrimaryBaseEntity {
  @ApiProperty()
  @Column({ type: "varchar", length: 128 })
  @Index()
  idempotencyKey: string;

  @ApiProperty({ example: "POST" })
  @Column({ type: "varchar", length: 10 })
  requestMethod: string;

  @ApiProperty({ example: "/api/client/outbound/:id/ship" })
  @Column({ type: "varchar", length: 255 })
  requestPath: string;

  @ApiProperty({ enum: NSIdempotency.EStatus })
  @Column({ type: "varchar", default: NSIdempotency.EStatus.IN_PROGRESS })
  status: NSIdempotency.EStatus;

  @ApiPropertyOptional()
  @Column({ type: "int", nullable: true })
  responseStatus?: number | null;

  @ApiPropertyOptional()
  @Column({ type: "jsonb", nullable: true })
  responseBody?: Record<string, unknown> | null;

  @ApiProperty()
  @Column({ type: "timestamptz" })
  expiresAt: Date;
}

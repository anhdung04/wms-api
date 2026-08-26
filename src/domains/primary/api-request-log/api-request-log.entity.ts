import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Column, Entity, Index } from "typeorm";
import { PrimaryBaseEntity } from "~/domains/primary/primary-base.entity";

@Entity("api_request_logs")
@Index(["tenantId", "createdDate"])
@Index(["apiKeyId", "createdDate"])
export class ApiRequestLogEntity extends PrimaryBaseEntity {
  @ApiProperty()
  @Column({ type: "uuid" })
  apiKeyId: string;

  @ApiProperty({ example: "POST" })
  @Column({ type: "varchar", length: 10 })
  method: string;

  @ApiProperty({ example: "/api/v1/outbound" })
  @Column({ type: "varchar", length: 500 })
  path: string;

  @ApiProperty({ example: 201 })
  @Column({ type: "int" })
  statusCode: number;

  @ApiProperty({ example: 42 })
  @Column({ type: "int" })
  durationMs: number;

  @ApiPropertyOptional()
  @Column({ type: "jsonb", nullable: true })
  requestBody?: Record<string, unknown> | null;

  @ApiPropertyOptional()
  @Column({ type: "jsonb", nullable: true })
  responseBody?: Record<string, unknown> | null;

  @ApiPropertyOptional()
  @Column({ type: "varchar", length: 64, nullable: true })
  clientIp?: string | null;

  @ApiPropertyOptional()
  @Column({ type: "varchar", length: 500, nullable: true })
  userAgent?: string | null;
}

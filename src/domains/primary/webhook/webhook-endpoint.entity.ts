import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Column, Entity, Index } from "typeorm";
import { NSWebhook } from "~/common/enums";
import { PrimaryBaseEntity } from "~/domains/primary/primary-base.entity";

@Entity("webhook_endpoints")
export class WebhookEndpointEntity extends PrimaryBaseEntity {
  @ApiProperty({ example: "https://partner.example.com/hooks/wms" })
  @Column({ type: "varchar", length: 500 })
  url: string;

  @ApiPropertyOptional({ description: "HMAC secret (optional MVP)" })
  @Column({ type: "varchar", length: 255, nullable: true })
  secret?: string | null;

  @ApiProperty({ enum: NSWebhook.EEvent, isArray: true })
  @Column({ type: "simple-array" })
  events: NSWebhook.EEvent[];

  @ApiProperty({ default: true })
  @Column({ type: "boolean", default: true })
  isActive: boolean;

  @ApiPropertyOptional()
  @Column({ type: "varchar", length: 255, nullable: true })
  description?: string | null;
}

import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Column, Entity, Index, JoinColumn, ManyToOne } from "typeorm";
import { NSWebhook } from "~/common/enums";
import { PrimaryBaseEntity } from "~/domains/primary/primary-base.entity";
import { WebhookEndpointEntity } from "./webhook-endpoint.entity";

@Entity("webhook_deliveries")
export class WebhookDeliveryEntity extends PrimaryBaseEntity {
  @ApiProperty()
  @Column({ type: "uuid" })
  @Index()
  webhookEndpointId: string;

  @ApiProperty({ enum: NSWebhook.EEvent })
  @Column({ type: "varchar" })
  @Index()
  event: NSWebhook.EEvent;

  @ApiProperty()
  @Column({ type: "jsonb" })
  payload: Record<string, unknown>;

  @ApiProperty({ enum: NSWebhook.EDeliveryStatus })
  @Column({ type: "varchar", default: NSWebhook.EDeliveryStatus.PENDING })
  status: NSWebhook.EDeliveryStatus;

  @ApiPropertyOptional()
  @Column({ type: "int", nullable: true })
  responseCode?: number | null;

  @ApiPropertyOptional()
  @Column({ type: "text", nullable: true })
  responseBody?: string | null;

  @ApiProperty({ default: 0 })
  @Column({ type: "int", default: 0 })
  attemptCount: number;

  @ApiPropertyOptional()
  @Column({ type: "timestamptz", nullable: true })
  deliveredAt?: Date | null;

  @ManyToOne(() => WebhookEndpointEntity, { onDelete: "CASCADE" })
  @JoinColumn({ name: "webhookEndpointId" })
  endpoint: WebhookEndpointEntity;
}

import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Column, Entity, Index, Unique } from "typeorm";
import { NSOutbox } from "~/common/enums";
import { PrimaryBaseEntity } from "~/domains/primary/primary-base.entity";

@Entity("outbox_messages")
@Unique(["idempotencyKey"])
export class OutboxMessageEntity extends PrimaryBaseEntity {
  @ApiProperty({ example: "inbound.received" })
  @Column({ type: "varchar", length: 100 })
  @Index()
  eventName: string;

  @ApiProperty()
  @Column({ type: "jsonb" })
  payload: Record<string, unknown>;

  @ApiProperty({ enum: NSOutbox.EStatus })
  @Column({ type: "varchar", default: NSOutbox.EStatus.PENDING })
  @Index()
  status: NSOutbox.EStatus;

  /** Dedup key — same key is not enqueued twice (idempotent write). */
  @ApiProperty({ example: "inbound.received:uuid" })
  @Column({ type: "varchar", length: 200 })
  idempotencyKey: string;

  @ApiProperty({ default: 0 })
  @Column({ type: "int", default: 0 })
  attempts: number;

  @ApiPropertyOptional()
  @Column({ type: "timestamptz", nullable: true })
  publishedAt?: Date | null;

  @ApiPropertyOptional()
  @Column({ type: "text", nullable: true })
  lastError?: string | null;
}

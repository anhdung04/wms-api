import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Column, Entity, Index, JoinColumn, ManyToOne } from "typeorm";
import { PrimaryBaseEntity } from "~/domains/primary/primary-base.entity";
import { HandoverSessionEntity } from "./handover-session.entity";
import { ShipmentEntity } from "~/domains/primary/shipment/shipment.entity";
import { OutboundEntity } from "~/domains/primary/outbound/outbound.entity";
import { ContainerEntity } from "~/domains/primary/container/container.entity";

@Entity("handover_details")
export class HandoverDetailEntity extends PrimaryBaseEntity {
  @ApiProperty()
  @Column({ type: "uuid" })
  @Index()
  sessionId: string;

  @ApiProperty()
  @Column({ type: "uuid" })
  @Index()
  shipmentId: string;

  @ApiProperty()
  @Column({ type: "uuid" })
  @Index()
  outboundId: string;

  @ApiPropertyOptional({ description: "Scanned ship container (M17)" })
  @Column({ type: "uuid", nullable: true })
  @Index()
  containerId?: string | null;

  @ApiPropertyOptional({ example: "AWB-001" })
  @Column({ type: "varchar", length: 100, nullable: true })
  awbNumber?: string | null;

  @ApiPropertyOptional()
  @Column({ type: "timestamptz", nullable: true })
  rejectedAt?: Date | null;

  @ApiPropertyOptional()
  @Column({ type: "varchar", length: 500, nullable: true })
  rejectReason?: string | null;

  @ManyToOne(() => HandoverSessionEntity, { onDelete: "CASCADE" })
  @JoinColumn({ name: "sessionId" })
  session: HandoverSessionEntity;

  @ManyToOne(() => ShipmentEntity)
  @JoinColumn({ name: "shipmentId" })
  shipment: ShipmentEntity;

  @ManyToOne(() => OutboundEntity)
  @JoinColumn({ name: "outboundId" })
  outbound: OutboundEntity;

  @ManyToOne(() => ContainerEntity, { nullable: true, onDelete: "SET NULL" })
  @JoinColumn({ name: "containerId" })
  container?: ContainerEntity | null;
}

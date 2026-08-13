import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Column, Entity, Index, JoinColumn, ManyToOne } from "typeorm";
import { PrimaryBaseEntity } from "~/domains/primary/primary-base.entity";
import { HandoverSessionEntity } from "./handover-session.entity";
import { ShipmentEntity } from "~/domains/primary/shipment/shipment.entity";
import { OutboundEntity } from "~/domains/primary/outbound/outbound.entity";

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

  @ApiPropertyOptional({ example: "AWB-001" })
  @Column({ type: "varchar", length: 100, nullable: true })
  awbNumber?: string | null;

  @ManyToOne(() => HandoverSessionEntity, { onDelete: "CASCADE" })
  @JoinColumn({ name: "sessionId" })
  session: HandoverSessionEntity;

  @ManyToOne(() => ShipmentEntity)
  @JoinColumn({ name: "shipmentId" })
  shipment: ShipmentEntity;

  @ManyToOne(() => OutboundEntity)
  @JoinColumn({ name: "outboundId" })
  outbound: OutboundEntity;
}

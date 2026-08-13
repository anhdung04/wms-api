import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Column, Entity, Index, JoinColumn, ManyToOne } from "typeorm";
import { NSOutbound } from "~/common/enums";
import { PrimaryBaseEntity } from "~/domains/primary/primary-base.entity";
import { OutboundEntity } from "~/domains/primary/outbound/outbound.entity";
import { CarrierEntity } from "~/domains/primary/carrier/carrier.entity";
import { WarehouseEntity } from "~/domains/primary/warehouse/warehouse.entity";

@Entity("shipments")
export class ShipmentEntity extends PrimaryBaseEntity {
  @ApiProperty()
  @Column({ type: "uuid" })
  @Index()
  outboundId: string;

  @ApiProperty()
  @Column({ type: "uuid" })
  @Index()
  warehouseId: string;

  @ApiPropertyOptional()
  @Column({ type: "uuid", nullable: true })
  carrierId?: string | null;

  @ApiPropertyOptional({ example: "VN123456789" })
  @Column({ type: "varchar", length: 100, nullable: true })
  trackingNumber?: string | null;

  @ApiProperty({ enum: NSOutbound.EShipmentStatus })
  @Column({
    type: "varchar",
    default: NSOutbound.EShipmentStatus.CREATED,
  })
  status: NSOutbound.EShipmentStatus;

  @ApiPropertyOptional()
  @Column({ type: "timestamptz", nullable: true })
  shippedAt?: Date | null;

  @ManyToOne(() => OutboundEntity, { onDelete: "CASCADE" })
  @JoinColumn({ name: "outboundId" })
  outbound: OutboundEntity;

  @ManyToOne(() => WarehouseEntity)
  @JoinColumn({ name: "warehouseId" })
  warehouse: WarehouseEntity;

  @ManyToOne(() => CarrierEntity, { nullable: true })
  @JoinColumn({ name: "carrierId" })
  carrier?: CarrierEntity | null;
}

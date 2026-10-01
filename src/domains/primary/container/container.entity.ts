import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Column, Entity, Index, JoinColumn, ManyToOne } from "typeorm";
import { NSOutbound } from "~/common/enums";
import { PrimaryBaseEntity } from "~/domains/primary/primary-base.entity";
import { OutboundEntity } from "~/domains/primary/outbound/outbound.entity";
import { WarehouseEntity } from "~/domains/primary/warehouse/warehouse.entity";
import { PackEntity } from "~/domains/primary/packing/pack.entity";
import { ShipmentEntity } from "~/domains/primary/shipment/shipment.entity";

@Entity("containers")
@Index("UQ_containers_tenant_barcode", ["tenantId", "barcode"], {
  unique: true,
})
export class ContainerEntity extends PrimaryBaseEntity {
  @ApiProperty({ example: "CNT-SO1-01" })
  @Column({ type: "varchar", length: 50 })
  @Index()
  barcode: string;

  @ApiProperty()
  @Column({ type: "uuid" })
  @Index()
  warehouseId: string;

  @ApiProperty()
  @Column({ type: "uuid" })
  @Index()
  outboundId: string;

  @ApiProperty()
  @Column({ type: "uuid" })
  @Index()
  packId: string;

  @ApiPropertyOptional()
  @Column({ type: "uuid", nullable: true })
  @Index()
  shipmentId?: string | null;

  @ApiProperty({ enum: NSOutbound.EContainerStatus })
  @Column({
    type: "varchar",
    default: NSOutbound.EContainerStatus.ACTIVE,
  })
  status: NSOutbound.EContainerStatus;

  @ManyToOne(() => WarehouseEntity)
  @JoinColumn({ name: "warehouseId" })
  warehouse: WarehouseEntity;

  @ManyToOne(() => OutboundEntity, { onDelete: "CASCADE" })
  @JoinColumn({ name: "outboundId" })
  outbound: OutboundEntity;

  @ManyToOne(() => PackEntity, { onDelete: "CASCADE" })
  @JoinColumn({ name: "packId" })
  pack: PackEntity;

  @ManyToOne(() => ShipmentEntity, { nullable: true, onDelete: "SET NULL" })
  @JoinColumn({ name: "shipmentId" })
  shipment?: ShipmentEntity | null;
}

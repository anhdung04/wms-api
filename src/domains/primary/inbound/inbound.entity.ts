import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
} from "typeorm";
import { NSInbound } from "~/common/enums";
import { PrimaryBaseEntity } from "~/domains/primary/primary-base.entity";
import { WarehouseEntity } from "~/domains/primary/warehouse/warehouse.entity";
import { SupplierEntity } from "~/domains/primary/supplier/supplier.entity";
import { InboundItemEntity } from "./inbound-item.entity";

@Entity("inbounds")
export class InboundEntity extends PrimaryBaseEntity {
  @ApiProperty({ example: "ASN-2026-0001" })
  @Column({ type: "varchar", length: 50 })
  @Index()
  referenceNumber: string;

  @ApiProperty()
  @Column({ type: "uuid" })
  @Index()
  warehouseId: string;

  @ApiPropertyOptional()
  @Column({ type: "uuid", nullable: true })
  supplierId?: string | null;

  @ApiProperty({ enum: NSInbound.EInboundStatus })
  @Column({ type: "varchar", default: NSInbound.EInboundStatus.PLANNED })
  status: NSInbound.EInboundStatus;

  @ApiPropertyOptional({ example: "2026-08-10" })
  @Column({ type: "date", nullable: true })
  plannedArrivalDate?: string | null;

  @ApiPropertyOptional()
  @Column({ type: "timestamptz", nullable: true })
  receivedDate?: Date | null;

  @ApiPropertyOptional()
  @Column({ type: "text", nullable: true })
  note?: string | null;

  @ManyToOne(() => WarehouseEntity)
  @JoinColumn({ name: "warehouseId" })
  warehouse: WarehouseEntity;

  @ManyToOne(() => SupplierEntity, { nullable: true })
  @JoinColumn({ name: "supplierId" })
  supplier?: SupplierEntity | null;

  @OneToMany(() => InboundItemEntity, (item) => item.inbound)
  items: InboundItemEntity[];
}

import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
} from "typeorm";
import { NSOutbound } from "~/common/enums";
import { PrimaryBaseEntity } from "~/domains/primary/primary-base.entity";
import { WarehouseEntity } from "~/domains/primary/warehouse/warehouse.entity";
import { CustomerEntity } from "~/domains/primary/customer/customer.entity";
import { OutboundItemEntity } from "./outbound-item.entity";

@Entity("outbounds")
export class OutboundEntity extends PrimaryBaseEntity {
  @ApiProperty({ example: "SO-2026-0001" })
  @Column({ type: "varchar", length: 50 })
  @Index()
  referenceNumber: string;

  @ApiProperty()
  @Column({ type: "uuid" })
  @Index()
  warehouseId: string;

  @ApiPropertyOptional()
  @Column({ type: "uuid", nullable: true })
  customerId?: string | null;

  @ApiProperty({ enum: NSOutbound.EOutboundStatus })
  @Column({ type: "varchar", default: NSOutbound.EOutboundStatus.PENDING })
  status: NSOutbound.EOutboundStatus;

  @ApiPropertyOptional({ example: "2026-08-15" })
  @Column({ type: "date", nullable: true })
  requestedShipDate?: string | null;

  @ApiPropertyOptional()
  @Column({ type: "timestamptz", nullable: true })
  shippedDate?: Date | null;

  @ApiPropertyOptional()
  @Column({ type: "text", nullable: true })
  note?: string | null;

  @ApiPropertyOptional({ description: "Pick wave this outbound belongs to (M16)" })
  @Column({ type: "uuid", nullable: true })
  @Index()
  waveId?: string | null;

  @ManyToOne(() => WarehouseEntity)
  @JoinColumn({ name: "warehouseId" })
  warehouse: WarehouseEntity;

  @ManyToOne(() => CustomerEntity, { nullable: true })
  @JoinColumn({ name: "customerId" })
  customer?: CustomerEntity | null;

  @ManyToOne("WaveEntity", { nullable: true })
  @JoinColumn({ name: "waveId" })
  wave?: any | null;

  @OneToMany(() => OutboundItemEntity, (item) => item.outbound)
  items: OutboundItemEntity[];
}

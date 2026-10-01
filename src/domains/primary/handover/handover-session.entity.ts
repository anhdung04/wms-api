import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Column, Entity, Index, JoinColumn, ManyToOne } from "typeorm";
import { NSOutbound } from "~/common/enums";
import { PrimaryBaseEntity } from "~/domains/primary/primary-base.entity";
import { CarrierEntity } from "~/domains/primary/carrier/carrier.entity";
import { WarehouseEntity } from "~/domains/primary/warehouse/warehouse.entity";

@Entity("handover_sessions")
export class HandoverSessionEntity extends PrimaryBaseEntity {
  @ApiProperty()
  @Column({ type: "uuid" })
  @Index()
  warehouseId: string;

  @ApiPropertyOptional()
  @Column({ type: "uuid", nullable: true })
  carrierId?: string | null;

  @ApiProperty({ enum: NSOutbound.EHandoverStatus })
  @Column({
    type: "varchar",
    default: NSOutbound.EHandoverStatus.IN_PROGRESS,
  })
  status: NSOutbound.EHandoverStatus;

  @ApiPropertyOptional()
  @Column({ type: "text", nullable: true })
  note?: string | null;

  @ApiPropertyOptional()
  @Column({ type: "timestamptz", nullable: true })
  completedAt?: Date | null;

  @ManyToOne(() => WarehouseEntity)
  @JoinColumn({ name: "warehouseId" })
  warehouse: WarehouseEntity;

  @ManyToOne(() => CarrierEntity, { nullable: true })
  @JoinColumn({ name: "carrierId" })
  carrier?: CarrierEntity | null;
}

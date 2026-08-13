import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Column, Entity, Index, JoinColumn, ManyToOne } from "typeorm";
import { NSOutbound } from "~/common/enums";
import { PrimaryBaseEntity } from "~/domains/primary/primary-base.entity";
import { WarehouseEntity } from "~/domains/primary/warehouse/warehouse.entity";

@Entity("waves")
export class WaveEntity extends PrimaryBaseEntity {
  @ApiProperty({ example: "WV-ABC123" })
  @Column({ type: "varchar", length: 50 })
  @Index()
  code: string;

  @ApiProperty()
  @Column({ type: "uuid" })
  @Index()
  warehouseId: string;

  @ApiProperty({ enum: NSOutbound.EWaveStatus })
  @Column({
    type: "varchar",
    default: NSOutbound.EWaveStatus.CREATED,
  })
  status: NSOutbound.EWaveStatus;

  @ApiPropertyOptional()
  @Column({ type: "text", nullable: true })
  note?: string | null;

  @ApiPropertyOptional()
  @Column({ type: "timestamptz", nullable: true })
  releasedAt?: Date | null;

  @ApiPropertyOptional()
  @Column({ type: "timestamptz", nullable: true })
  completedAt?: Date | null;

  @ManyToOne(() => WarehouseEntity)
  @JoinColumn({ name: "warehouseId" })
  warehouse: WarehouseEntity;
}

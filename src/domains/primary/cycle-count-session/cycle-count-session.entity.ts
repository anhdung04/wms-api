import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Column, Entity, Index, JoinColumn, ManyToOne, OneToMany } from "typeorm";
import { NSCycleCount } from "~/common/enums";
import { PrimaryBaseEntity } from "~/domains/primary/primary-base.entity";
import { WarehouseEntity } from "~/domains/primary/warehouse/warehouse.entity";
import { CycleCountDetailEntity } from "../cycle-count-detail/cycle-count-detail.entity";

@Entity("cycle_count_sessions")
export class CycleCountSessionEntity extends PrimaryBaseEntity {
  @ApiProperty()
  @Column({ type: "uuid" })
  @Index()
  warehouseId: string;

  @ApiProperty({ example: "CC-2026-001" })
  @Column({ type: "varchar", length: 50 })
  code: string;

  @ApiProperty({ example: "Cycle count aisle A" })
  @Column({ type: "varchar", length: 255 })
  name: string;

  @ApiProperty({ enum: NSCycleCount.ESessionStatus })
  @Column({
    type: "varchar",
    default: NSCycleCount.ESessionStatus.DRAFT,
  })
  status: NSCycleCount.ESessionStatus;

  @ApiPropertyOptional()
  @Column({ type: "timestamptz", nullable: true })
  startedAt?: Date | null;

  @ApiPropertyOptional()
  @Column({ type: "timestamptz", nullable: true })
  completedAt?: Date | null;

  @ApiPropertyOptional()
  @Column({ type: "text", nullable: true })
  notes?: string | null;

  @ManyToOne(() => WarehouseEntity)
  @JoinColumn({ name: "warehouseId" })
  warehouse: WarehouseEntity;

  @OneToMany(() => CycleCountDetailEntity, (d) => d.session)
  details: CycleCountDetailEntity[];
}

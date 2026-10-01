import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Column, Entity, Index, JoinColumn, ManyToOne } from "typeorm";
import { NSLocation } from "~/common/enums";
import { PrimaryBaseEntity } from "~/domains/primary/primary-base.entity";
import { LevelEntity } from "../level/level.entity";
import { WarehouseEntity } from "../warehouse/warehouse.entity";

@Entity("locations")
export class LocationEntity extends PrimaryBaseEntity {
  @ApiProperty({ example: "A-01-01-01" })
  @Column({ type: "varchar", length: 50 })
  @Index()
  code: string;

  @ApiProperty({ example: "Vị trí 01" })
  @Column({ type: "varchar", length: 255 })
  name: string;

  @ApiProperty({ enum: NSLocation.ELocationType })
  @Column({
    type: "varchar",
    default: NSLocation.ELocationType.STORAGE,
  })
  locationType: NSLocation.ELocationType;

  @ApiProperty({ enum: NSLocation.EStatus })
  @Column({ type: "varchar", default: NSLocation.EStatus.ACTIVE })
  status: NSLocation.EStatus;

  @ApiProperty()
  @Column({ type: "uuid" })
  levelId: string;

  /** Denormalized for fast filter + warehouse scope */
  @ApiProperty()
  @Column({ type: "uuid" })
  @Index()
  warehouseId: string;

  @ApiPropertyOptional({ description: "Max pallets allowed; null = unlimited" })
  @Column({ type: "int", nullable: true })
  maxPallets?: number | null;

  @ApiProperty({ example: 0 })
  @Column({ type: "int", default: 0 })
  currentPallets: number;

  @ManyToOne(() => LevelEntity, (level) => level.locations)
  @JoinColumn({ name: "levelId" })
  level: LevelEntity;

  @ManyToOne(() => WarehouseEntity, (wh) => wh.locations)
  @JoinColumn({ name: "warehouseId" })
  warehouse: WarehouseEntity;
}

import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Column, Entity, JoinColumn, ManyToOne, OneToMany } from "typeorm";
import { NSWarehouse } from "~/common/enums";
import { PrimaryBaseEntity } from "~/domains/primary/primary-base.entity";
import { WarehouseEntity } from "../warehouse/warehouse.entity";
import { AisleEntity } from "../aisle/aisle.entity";

@Entity("zones")
export class ZoneEntity extends PrimaryBaseEntity {
  @ApiProperty({ example: "Khu lạnh" })
  @Column({ type: "varchar", length: 255 })
  name: string;

  @ApiProperty({ example: "Z-COLD" })
  @Column({ type: "varchar", length: 50 })
  code: string;

  @ApiPropertyOptional()
  @Column({ type: "text", nullable: true })
  description?: string;

  @ApiProperty()
  @Column({ type: "uuid" })
  warehouseId: string;

  @ApiProperty({ enum: NSWarehouse.EStatus })
  @Column({ type: "varchar", default: NSWarehouse.EStatus.ACTIVE })
  status: NSWarehouse.EStatus;

  @ManyToOne(() => WarehouseEntity, (wh) => wh.zones)
  @JoinColumn({ name: "warehouseId" })
  warehouse: WarehouseEntity;

  @OneToMany(() => AisleEntity, (aisle) => aisle.zone)
  aisles: AisleEntity[];
}

import { ApiProperty } from "@nestjs/swagger";
import { Column, Entity, JoinColumn, ManyToOne, OneToMany } from "typeorm";
import { NSWarehouse } from "~/common/enums";
import { PrimaryBaseEntity } from "~/domains/primary/primary-base.entity";
import { AisleEntity } from "../aisle/aisle.entity";
import { LevelEntity } from "../level/level.entity";

@Entity("racks")
export class RackEntity extends PrimaryBaseEntity {
  @ApiProperty({ example: "Kệ 01" })
  @Column({ type: "varchar", length: 255 })
  name: string;

  @ApiProperty({ example: "R-01" })
  @Column({ type: "varchar", length: 50 })
  code: string;

  @ApiProperty()
  @Column({ type: "uuid" })
  aisleId: string;

  @ApiProperty({ enum: NSWarehouse.EStatus })
  @Column({ type: "varchar", default: NSWarehouse.EStatus.ACTIVE })
  status: NSWarehouse.EStatus;

  @ManyToOne(() => AisleEntity, (aisle) => aisle.racks)
  @JoinColumn({ name: "aisleId" })
  aisle: AisleEntity;

  @OneToMany(() => LevelEntity, (level) => level.rack)
  levels: LevelEntity[];
}

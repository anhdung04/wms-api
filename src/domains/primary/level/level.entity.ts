import { ApiProperty } from "@nestjs/swagger";
import { Column, Entity, JoinColumn, ManyToOne, OneToMany } from "typeorm";
import { NSWarehouse } from "~/common/enums";
import { PrimaryBaseEntity } from "~/domains/primary/primary-base.entity";
import { RackEntity } from "../rack/rack.entity";
import { LocationEntity } from "../location/location.entity";

@Entity("levels")
export class LevelEntity extends PrimaryBaseEntity {
  @ApiProperty({ example: "Tầng 1" })
  @Column({ type: "varchar", length: 255 })
  name: string;

  @ApiProperty({ example: "L-01" })
  @Column({ type: "varchar", length: 50 })
  code: string;

  @ApiProperty()
  @Column({ type: "uuid" })
  rackId: string;

  @ApiProperty({ enum: NSWarehouse.EStatus })
  @Column({ type: "varchar", default: NSWarehouse.EStatus.ACTIVE })
  status: NSWarehouse.EStatus;

  @ManyToOne(() => RackEntity, (rack) => rack.levels)
  @JoinColumn({ name: "rackId" })
  rack: RackEntity;

  @OneToMany(() => LocationEntity, (location) => location.level)
  locations: LocationEntity[];
}

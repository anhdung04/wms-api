import { ApiProperty } from "@nestjs/swagger";
import { Column, Entity, JoinColumn, ManyToOne, OneToMany } from "typeorm";
import { NSWarehouse } from "~/common/enums";
import { PrimaryBaseEntity } from "~/domains/primary/primary-base.entity";
import { ZoneEntity } from "../zone/zone.entity";
import { RackEntity } from "../rack/rack.entity";

@Entity("aisles")
export class AisleEntity extends PrimaryBaseEntity {
  @ApiProperty({ example: "Dãy A" })
  @Column({ type: "varchar", length: 255 })
  name: string;

  @ApiProperty({ example: "A-01" })
  @Column({ type: "varchar", length: 50 })
  code: string;

  @ApiProperty()
  @Column({ type: "uuid" })
  zoneId: string;

  @ApiProperty({ enum: NSWarehouse.EStatus })
  @Column({ type: "varchar", default: NSWarehouse.EStatus.ACTIVE })
  status: NSWarehouse.EStatus;

  @ManyToOne(() => ZoneEntity, (zone) => zone.aisles)
  @JoinColumn({ name: "zoneId" })
  zone: ZoneEntity;

  @OneToMany(() => RackEntity, (rack) => rack.aisle)
  racks: RackEntity[];
}

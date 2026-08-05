import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Column, Entity, OneToMany } from "typeorm";
import { NSWarehouse } from "~/common/enums";
import { PrimaryBaseEntity } from "~/domains/primary/primary-base.entity";
import { ZoneEntity } from "../zone/zone.entity";
import { LocationEntity } from "../location/location.entity";
import { WarehouseMemberEntity } from "../warehouse-member/warehouse-member.entity";

@Entity("warehouses")
export class WarehouseEntity extends PrimaryBaseEntity {
  @ApiProperty({ example: "Kho trung tâm" })
  @Column({ type: "varchar", length: 255 })
  name: string;

  @ApiProperty({ example: "WH-HN-01" })
  @Column({ type: "varchar", length: 50 })
  code: string;

  @ApiPropertyOptional({ example: "Số 1 Nguyễn Trãi, Hà Nội" })
  @Column({ type: "text", nullable: true })
  locationAddress?: string;

  @ApiProperty({ enum: NSWarehouse.EStatus })
  @Column({ type: "varchar", default: NSWarehouse.EStatus.ACTIVE })
  status: NSWarehouse.EStatus;

  @OneToMany(() => ZoneEntity, (zone) => zone.warehouse)
  zones: ZoneEntity[];

  @OneToMany(() => LocationEntity, (location) => location.warehouse)
  locations: LocationEntity[];

  @OneToMany(() => WarehouseMemberEntity, (wm) => wm.warehouse)
  warehouseMembers: WarehouseMemberEntity[];
}

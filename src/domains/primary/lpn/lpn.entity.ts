import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Column, Entity, Index, JoinColumn, ManyToOne } from "typeorm";
import { NSLpn } from "~/common/enums";
import { PrimaryBaseEntity } from "~/domains/primary/primary-base.entity";
import { LocationEntity } from "~/domains/primary/location/location.entity";
import { WarehouseEntity } from "~/domains/primary/warehouse/warehouse.entity";

@Entity("lpns")
@Index("UQ_lpns_tenant_lpnNumber", ["tenantId", "lpnNumber"], { unique: true })
export class LpnEntity extends PrimaryBaseEntity {
  @ApiProperty({ example: "LPN-0001" })
  @Column({ type: "varchar", length: 50 })
  @Index()
  lpnNumber: string;

  @ApiProperty()
  @Column({ type: "uuid" })
  @Index()
  warehouseId: string;

  @ApiPropertyOptional()
  @Column({ type: "uuid", nullable: true })
  locationId?: string | null;

  @ApiProperty({ enum: NSLpn.EStatus })
  @Column({ type: "varchar", default: NSLpn.EStatus.AVAILABLE })
  status: NSLpn.EStatus;

  @ManyToOne(() => WarehouseEntity)
  @JoinColumn({ name: "warehouseId" })
  warehouse: WarehouseEntity;

  @ManyToOne(() => LocationEntity, { nullable: true })
  @JoinColumn({ name: "locationId" })
  location?: LocationEntity | null;
}

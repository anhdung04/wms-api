import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Column, Entity, Index } from "typeorm";
import { PrimaryBaseEntity } from "~/domains/primary/primary-base.entity";

@Entity("storage_snapshots")
@Index(["tenantId", "snapshotDate"])
@Index(["tenantId", "warehouseId", "customerId", "productId", "snapshotDate"])
export class StorageSnapshotEntity extends PrimaryBaseEntity {
  @ApiProperty({ example: "2026-08-25" })
  @Column({ type: "date" })
  snapshotDate: string;

  @ApiProperty()
  @Column({ type: "uuid" })
  customerId: string;

  @ApiProperty()
  @Column({ type: "uuid" })
  warehouseId: string;

  @ApiProperty()
  @Column({ type: "uuid" })
  productId: string;

  @ApiProperty({ example: 100 })
  @Column({ type: "numeric", default: 0 })
  quantity: number;

  @ApiPropertyOptional()
  @Column({ type: "numeric", nullable: true })
  palletCount?: number | null;

  @ApiPropertyOptional()
  @Column({ type: "numeric", nullable: true })
  cbm?: number | null;

  @ApiPropertyOptional()
  @Column({ type: "numeric", nullable: true })
  weight?: number | null;
}

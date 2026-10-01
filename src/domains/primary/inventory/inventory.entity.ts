import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Check, Column, Entity, Index, JoinColumn, ManyToOne } from "typeorm";
import { NSInventory } from "~/common/enums";
import { PrimaryBaseEntity } from "~/domains/primary/primary-base.entity";
import { ContainerEntity } from "~/domains/primary/container/container.entity";
import { LocationEntity } from "~/domains/primary/location/location.entity";
import { LpnEntity } from "~/domains/primary/lpn/lpn.entity";
import { ProductEntity } from "~/domains/primary/product/product.entity";
import { WarehouseEntity } from "~/domains/primary/warehouse/warehouse.entity";

@Entity("inventories")
@Check(`"quantity" >= 0`)
export class InventoryEntity extends PrimaryBaseEntity {
  @ApiProperty()
  @Column({ type: "uuid" })
  @Index()
  warehouseId: string;

  @ApiProperty()
  @Column({ type: "uuid" })
  @Index()
  productId: string;

  @ApiProperty()
  @Column({ type: "uuid" })
  @Index()
  locationId: string;

  @ApiPropertyOptional()
  @Column({ type: "uuid", nullable: true })
  @Index()
  lpnId?: string | null;

  @ApiPropertyOptional({
    description: "Ship container stamp on staging stock (M14)",
  })
  @Column({ type: "uuid", nullable: true })
  @Index()
  containerId?: string | null;

  @ApiProperty({ example: 10 })
  @Column({ type: "integer", default: 0 })
  quantity: number;

  @ApiProperty({ enum: NSInventory.EStatus })
  @Column({ type: "varchar", default: NSInventory.EStatus.GOOD })
  inventoryStatus: NSInventory.EStatus;

  @ApiPropertyOptional({ example: "LOT-2026-01" })
  @Column({ type: "varchar", length: 100, nullable: true })
  batchNumber?: string | null;

  @ApiPropertyOptional()
  @Column({ type: "date", nullable: true })
  expiryDate?: string | null;

  @ManyToOne(() => WarehouseEntity)
  @JoinColumn({ name: "warehouseId" })
  warehouse: WarehouseEntity;

  @ManyToOne(() => ProductEntity)
  @JoinColumn({ name: "productId" })
  product: ProductEntity;

  @ManyToOne(() => LocationEntity)
  @JoinColumn({ name: "locationId" })
  location: LocationEntity;

  @ManyToOne(() => LpnEntity, { nullable: true })
  @JoinColumn({ name: "lpnId" })
  lpn?: LpnEntity | null;

  @ManyToOne(() => ContainerEntity, { nullable: true })
  @JoinColumn({ name: "containerId" })
  container?: ContainerEntity | null;
}

import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Column, Entity, Index, JoinColumn, ManyToOne } from "typeorm";
import { NSInventory } from "~/common/enums";
import { PrimaryBaseEntity } from "~/domains/primary/primary-base.entity";
import { InventoryEntity } from "~/domains/primary/inventory/inventory.entity";
import { LocationEntity } from "~/domains/primary/location/location.entity";
import { LpnEntity } from "~/domains/primary/lpn/lpn.entity";
import { ProductEntity } from "~/domains/primary/product/product.entity";
import { WarehouseEntity } from "~/domains/primary/warehouse/warehouse.entity";

@Entity("inventory_transactions")
export class InventoryTransactionEntity extends PrimaryBaseEntity {
  @ApiProperty()
  @Column({ type: "uuid" })
  @Index()
  warehouseId: string;

  @ApiProperty()
  @Column({ type: "uuid" })
  @Index()
  productId: string;

  @ApiPropertyOptional()
  @Column({ type: "uuid", nullable: true })
  inventoryId?: string | null;

  @ApiPropertyOptional()
  @Column({ type: "uuid", nullable: true })
  lpnId?: string | null;

  @ApiProperty({ enum: NSInventory.ETransactionType })
  @Column({ type: "varchar" })
  transactionType: NSInventory.ETransactionType;

  /** Signed delta: + receive/adjust up, - adjust down / move out */
  @ApiProperty({ example: 5 })
  @Column({ type: "integer" })
  quantity: number;

  @ApiPropertyOptional()
  @Column({ type: "uuid", nullable: true })
  fromLocationId?: string | null;

  @ApiPropertyOptional()
  @Column({ type: "uuid", nullable: true })
  toLocationId?: string | null;

  @ApiPropertyOptional()
  @Column({ type: "text", nullable: true })
  notes?: string | null;

  @ApiPropertyOptional({ example: 10 })
  @Column({ type: "integer", nullable: true })
  beforeQty?: number | null;

  @ApiPropertyOptional({ example: 15 })
  @Column({ type: "integer", nullable: true })
  afterQty?: number | null;

  @ApiPropertyOptional({ example: "OUTBOUND_SHIP" })
  @Column({ type: "varchar", length: 64, nullable: true })
  referenceType?: string | null;

  @ApiPropertyOptional()
  @Column({ type: "uuid", nullable: true })
  @Index()
  referenceId?: string | null;

  @ManyToOne(() => WarehouseEntity)
  @JoinColumn({ name: "warehouseId" })
  warehouse: WarehouseEntity;

  @ManyToOne(() => ProductEntity)
  @JoinColumn({ name: "productId" })
  product: ProductEntity;

  @ManyToOne(() => InventoryEntity, { nullable: true })
  @JoinColumn({ name: "inventoryId" })
  inventory?: InventoryEntity | null;

  @ManyToOne(() => LpnEntity, { nullable: true })
  @JoinColumn({ name: "lpnId" })
  lpn?: LpnEntity | null;

  @ManyToOne(() => LocationEntity, { nullable: true })
  @JoinColumn({ name: "fromLocationId" })
  fromLocation?: LocationEntity | null;

  @ManyToOne(() => LocationEntity, { nullable: true })
  @JoinColumn({ name: "toLocationId" })
  toLocation?: LocationEntity | null;
}

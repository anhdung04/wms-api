import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Column, Entity, Index, JoinColumn, ManyToOne } from "typeorm";
import { NSOutbound } from "~/common/enums";
import { PrimaryBaseEntity } from "~/domains/primary/primary-base.entity";
import { InventoryEntity } from "~/domains/primary/inventory/inventory.entity";
import { LocationEntity } from "~/domains/primary/location/location.entity";
import { LpnEntity } from "~/domains/primary/lpn/lpn.entity";
import { OutboundEntity } from "~/domains/primary/outbound/outbound.entity";
import { OutboundItemEntity } from "~/domains/primary/outbound/outbound-item.entity";

@Entity("inventory_allocations")
export class InventoryAllocationEntity extends PrimaryBaseEntity {
  @ApiProperty()
  @Column({ type: "uuid" })
  @Index()
  outboundId: string;

  @ApiProperty()
  @Column({ type: "uuid" })
  @Index()
  outboundItemId: string;

  @ApiProperty()
  @Column({ type: "uuid" })
  @Index()
  inventoryId: string;

  @ApiProperty()
  @Column({ type: "uuid" })
  locationId: string;

  @ApiPropertyOptional()
  @Column({ type: "uuid", nullable: true })
  lpnId?: string | null;

  @ApiProperty({ example: 5 })
  @Column({ type: "int" })
  quantity: number;

  @ApiProperty({ enum: NSOutbound.EAllocationStatus })
  @Column({
    type: "varchar",
    default: NSOutbound.EAllocationStatus.ALLOCATED,
  })
  status: NSOutbound.EAllocationStatus;

  @ManyToOne(() => OutboundEntity, { onDelete: "CASCADE" })
  @JoinColumn({ name: "outboundId" })
  outbound: OutboundEntity;

  @ManyToOne(() => OutboundItemEntity, { onDelete: "CASCADE" })
  @JoinColumn({ name: "outboundItemId" })
  outboundItem: OutboundItemEntity;

  @ManyToOne(() => InventoryEntity)
  @JoinColumn({ name: "inventoryId" })
  inventory: InventoryEntity;

  @ManyToOne(() => LocationEntity)
  @JoinColumn({ name: "locationId" })
  location: LocationEntity;

  @ManyToOne(() => LpnEntity, { nullable: true })
  @JoinColumn({ name: "lpnId" })
  lpn?: LpnEntity | null;
}

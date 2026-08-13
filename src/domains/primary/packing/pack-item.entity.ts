import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Column, Entity, Index, JoinColumn, ManyToOne } from "typeorm";
import { PrimaryBaseEntity } from "~/domains/primary/primary-base.entity";
import { PackEntity } from "./pack.entity";
import { OutboundItemEntity } from "~/domains/primary/outbound/outbound-item.entity";
import { ContainerEntity } from "~/domains/primary/container/container.entity";

@Entity("pack_items")
export class PackItemEntity extends PrimaryBaseEntity {
  @ApiProperty()
  @Column({ type: "uuid" })
  @Index()
  packId: string;

  @ApiProperty()
  @Column({ type: "uuid" })
  @Index()
  outboundItemId: string;

  @ApiPropertyOptional({ description: "Ship container holding this line (M14)" })
  @Column({ type: "uuid", nullable: true })
  @Index()
  containerId?: string | null;

  @ApiProperty()
  @Column({ type: "uuid" })
  productId: string;

  @ApiProperty({ example: 5 })
  @Column({ type: "int" })
  quantity: number;

  @ApiPropertyOptional()
  @Column({ type: "varchar", length: 100, nullable: true })
  batchNumber?: string | null;

  @ApiPropertyOptional({ example: "2027-01-31" })
  @Column({ type: "date", nullable: true })
  expiryDate?: string | null;

  @ManyToOne(() => PackEntity, { onDelete: "CASCADE" })
  @JoinColumn({ name: "packId" })
  pack: PackEntity;

  @ManyToOne(() => OutboundItemEntity, { onDelete: "CASCADE" })
  @JoinColumn({ name: "outboundItemId" })
  outboundItem: OutboundItemEntity;

  @ManyToOne(() => ContainerEntity, { nullable: true, onDelete: "SET NULL" })
  @JoinColumn({ name: "containerId" })
  container?: ContainerEntity | null;
}
